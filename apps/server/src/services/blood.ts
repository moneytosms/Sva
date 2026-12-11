import type { CreateBloodRequest } from "@sva/contracts";
import { bloodRequestMatches, bloodRequests, donorProfiles, user } from "@sva/db";
import { and, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { audit } from "../audit";
import { assertCan, can, type AuthAction } from "../authz/can";
import type { DbTx } from "../dbtx";
import { AppError } from "../errors";
import { cancelByDedupePrefix } from "../notify/outbox";
import { nextEligibleDate, todayIst } from "./donor";
import type { Actor } from "./care";

// Columns used: blood_requests(id, requester_user_id, blood_group, component, units, hospital,
// district_code, needed_by, status, expires_at, notified_count, created_at, closed_at);
// blood_request_matches(id, request_id, donor_user_id, status, batch, notified_at, responded_at);
// donor_profiles(user_id, sex_at_birth, last_donation_date, available, withdrawn_at);
// user(id, name, phone). Contact (first name, phone) is read from the account at reveal time.

const HOUR = 3_600_000;
export const LIMITS = { perDay: 3, open: 2, minLeadMs: HOUR, maxLeadMs: 72 * HOUR, ttlMs: 24 * HOUR } as const;
const PHONE = /^\+91[6-9][0-9]{9}$/;

type Create = z.infer<typeof CreateBloodRequest>;
type Req = typeof bloodRequests.$inferSelect;
type Status = "open" | "fulfilled" | "closed" | "expired";
type Response = "accepted" | "declined";

const base = (a: Actor) => ({ actorUserId: a.user.id, actorRole: a.user.role, requestId: a.requestId ?? null, ipHash: a.ipHash ?? null });
const notFound = () => new AppError("NOT_FOUND", "Not found.");

// Non-owners and unmatched users get 404, never 403, so ids are not confirmed.
async function need(tx: DbTx, a: Actor, action: AuthAction, id: string): Promise<void> {
  if (!(await can(tx, a.user, action, id))) throw notFound();
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || "Sva user";
const statusAt = (r: Req, now: Date): Status => (r.status === "open" && r.expiresAt <= now ? "expired" : (r.status as Status));

async function loadRequest(tx: DbTx, id: string, lock = false): Promise<Req> {
  const q = tx.select().from(bloodRequests).where(eq(bloodRequests.id, id)).limit(1);
  const [r] = await (lock ? q.for("update") : q);
  if (!r) throw notFound();
  return r;
}

async function countsOf(tx: DbTx, requestId: string): Promise<{ notified: number; accepted: number; declined: number }> {
  const rows = await tx
    .select({ status: bloodRequestMatches.status, n: count() })
    .from(bloodRequestMatches)
    .where(eq(bloodRequestMatches.requestId, requestId))
    .groupBy(bloodRequestMatches.status);
  const by = Object.fromEntries(rows.map((x) => [x.status, Number(x.n)]));
  const accepted = by.accepted ?? 0;
  const declined = by.declined ?? 0;
  // "notified" is everyone matched, whatever they answered.
  return { notified: accepted + declined + (by.notified ?? 0) + (by.expired ?? 0), accepted, declined };
}

const common = (r: Req, now: Date) => ({
  id: r.id,
  bloodGroup: r.bloodGroup,
  component: r.component,
  units: r.units,
  hospital: r.hospital,
  district: r.districtCode,
  neededBy: r.neededBy.toISOString(),
  status: statusAt(r, now),
  expiresAt: r.expiresAt.toISOString(),
  createdAt: r.createdAt.toISOString(),
});

async function summaryFor(tx: DbTx, r: Req, role: "requester" | "donor", my: string | null, now: Date) {
  let contact: { name: string; phone: string } | null = null;
  if (role === "donor" && my === "accepted") {
    const [u] = await tx.select({ name: user.name, phone: user.phone }).from(user).where(eq(user.id, r.requesterUserId)).limit(1);
    if (u?.phone) contact = { name: firstName(u.name), phone: u.phone };
  }
  return { ...common(r, now), notifiedCount: (await countsOf(tx, r.id)).notified, myRole: role, myResponse: my, contact };
}

export async function createRequest(tx: DbTx, a: Actor, b: Create, now: Date) {
  await assertCan(tx, a.user, "blood_request.create");
  const uid = a.user.id;
  // Serialises concurrent creates by one account so the limits below cannot be raced.
  await tx.execute(sql`SELECT id FROM "user" WHERE id = ${uid} FOR UPDATE`);
  const [u] = await tx.select({ phone: user.phone }).from(user).where(eq(user.id, uid)).limit(1);
  if (!u?.phone || !PHONE.test(u.phone)) throw new AppError("INVALID_INPUT", "Add your mobile number to your account first.");
  const needed = Date.parse(b.neededBy);
  if (needed < now.getTime() + LIMITS.minLeadMs || needed > now.getTime() + LIMITS.maxLeadMs) {
    throw new AppError("INVALID_INPUT", "Needed by must be between 1 hour and 72 hours from now.");
  }
  const [day] = await tx
    .select({ n: count() })
    .from(bloodRequests)
    .where(and(eq(bloodRequests.requesterUserId, uid), gt(bloodRequests.createdAt, new Date(now.getTime() - LIMITS.ttlMs))));
  if (Number(day!.n) >= LIMITS.perDay) throw new AppError("RATE_LIMITED", "You can make 3 requests a day. Please try again later.");
  const [open] = await tx
    .select({ n: count() })
    .from(bloodRequests)
    .where(and(eq(bloodRequests.requesterUserId, uid), eq(bloodRequests.status, "open"), gt(bloodRequests.expiresAt, now)));
  if (Number(open!.n) >= LIMITS.open) throw new AppError("CONFLICT", "You already have 2 open requests. Close one first.");
  const [row] = await tx
    .insert(bloodRequests)
    .values({
      requesterUserId: uid,
      bloodGroup: b.bloodGroup,
      component: b.component,
      units: b.units,
      hospital: b.hospital,
      districtCode: b.district,
      neededBy: new Date(needed),
      expiresAt: new Date(Math.min(now.getTime() + LIMITS.ttlMs, needed)),
      createdAt: now,
    })
    .returning();
  await audit(tx, { ...base(a), action: "blood_request.create", outcome: "ok", resourceType: "blood_request", resourceId: row!.id, meta: { units: b.units } });
  return summaryFor(tx, row!, "requester", null, now);
}

export async function listMine(tx: DbTx, a: Actor, now: Date) {
  await assertCan(tx, a.user, "blood_request.create");
  const rows = await tx.select().from(bloodRequests).where(eq(bloodRequests.requesterUserId, a.user.id)).orderBy(desc(bloodRequests.createdAt), desc(bloodRequests.id));
  return { requests: await Promise.all(rows.map((r) => summaryFor(tx, r, "requester", null, now))) };
}

// Open requests matched to the caller that they have not answered yet.
export async function listForDonor(tx: DbTx, a: Actor, now: Date) {
  await assertCan(tx, a.user, "donor.manage");
  const rows = await tx
    .select({ r: bloodRequests })
    .from(bloodRequestMatches)
    .innerJoin(bloodRequests, eq(bloodRequests.id, bloodRequestMatches.requestId))
    .where(
      and(
        eq(bloodRequestMatches.donorUserId, a.user.id),
        eq(bloodRequestMatches.status, "notified"),
        eq(bloodRequests.status, "open"),
        gt(bloodRequests.expiresAt, now),
      ),
    )
    .orderBy(desc(bloodRequests.createdAt), desc(bloodRequests.id));
  return { requests: await Promise.all(rows.map((x) => summaryFor(tx, x.r, "donor", "notified", now))) };
}

export async function viewFor(tx: DbTx, a: Actor, id: string, now: Date) {
  await need(tx, a, "blood_request.read", id);
  const r = await loadRequest(tx, id);
  if (r.requesterUserId === a.user.id) {
    const accepted = await tx
      .select({ name: user.name, phone: user.phone })
      .from(bloodRequestMatches)
      .innerJoin(user, eq(user.id, bloodRequestMatches.donorUserId))
      .where(and(eq(bloodRequestMatches.requestId, id), eq(bloodRequestMatches.status, "accepted")))
      .orderBy(bloodRequestMatches.respondedAt, bloodRequestMatches.id);
    return {
      ...common(r, now),
      myRole: "requester" as const,
      counts: await countsOf(tx, id),
      acceptedDonors: accepted.filter((d) => d.phone).map((d) => ({ firstName: firstName(d.name), phone: d.phone! })),
    };
  }
  const [m] = await tx
    .select({ status: bloodRequestMatches.status })
    .from(bloodRequestMatches)
    .where(and(eq(bloodRequestMatches.requestId, id), eq(bloodRequestMatches.donorUserId, a.user.id)))
    .limit(1);
  return summaryFor(tx, r, "donor", m!.status, now);
}

export async function respond(tx: DbTx, a: Actor, id: string, response: Response, now: Date) {
  await need(tx, a, "blood_request.respond", id);
  const r = await loadRequest(tx, id, true);
  if (r.status !== "open" || r.expiresAt <= now) throw new AppError("REQUEST_EXPIRED", "This request is no longer open.");
  const [m] = await tx
    .select()
    .from(bloodRequestMatches)
    .where(and(eq(bloodRequestMatches.requestId, id), eq(bloodRequestMatches.donorUserId, a.user.id)))
    .for("update")
    .limit(1);
  if (!m) throw notFound();
  if (m.status !== response) {
    if (response === "accepted") await assertCanGive(tx, a.user.id, now);
    await tx.update(bloodRequestMatches).set({ status: response, respondedAt: now }).where(eq(bloodRequestMatches.id, m.id));
    await audit(tx, { ...base(a), action: "blood_request.respond", outcome: "ok", resourceType: "blood_request", resourceId: id, meta: { response } });
  }
  return summaryFor(tx, r, "donor", response, now);
}

// Accept re-checks the donor's own state: still opted in and available, out of cooldown, contactable.
async function assertCanGive(tx: DbTx, userId: string, now: Date): Promise<void> {
  const [p] = await tx
    .select({ sex: donorProfiles.sexAtBirth, last: donorProfiles.lastDonationDate, available: donorProfiles.available, withdrawnAt: donorProfiles.withdrawnAt, phone: user.phone })
    .from(donorProfiles)
    .innerJoin(user, eq(user.id, donorProfiles.userId))
    .where(eq(donorProfiles.userId, userId))
    .limit(1);
  if (!p || p.withdrawnAt || !p.available) throw new AppError("CONFLICT", "You are not available to donate right now.");
  const next = nextEligibleDate(p.last, p.sex === "male" || p.sex === "female" ? p.sex : "other");
  if (next && next > todayIst(now)) throw new AppError("CONFLICT", "You are not yet eligible to donate again.");
  if (!p.phone || !PHONE.test(p.phone)) throw new AppError("INVALID_INPUT", "Add your mobile number to your account first.");
}

// Idempotent: closing a closed or fulfilled request returns it unchanged.
export async function close(tx: DbTx, a: Actor, id: string, fulfilled: boolean, now: Date): Promise<{ id: string; status: "fulfilled" | "closed" }> {
  await need(tx, a, "blood_request.close", id);
  const r = await loadRequest(tx, id, true);
  if (r.status === "closed" || r.status === "fulfilled") return { id, status: r.status };
  const status = fulfilled ? "fulfilled" : "closed";
  await tx.update(bloodRequests).set({ status, closedAt: now }).where(eq(bloodRequests.id, id));
  await tx.update(bloodRequestMatches).set({ status: "expired" }).where(and(eq(bloodRequestMatches.requestId, id), eq(bloodRequestMatches.status, "notified")));
  await cancelByDedupePrefix(tx, `blood:${id}:`);
  await audit(tx, { ...base(a), action: "blood_request.close", outcome: "ok", resourceType: "blood_request", resourceId: id, meta: { outcome: status } });
  return { id, status };
}

// Account erasure: the registry deletes the rows; this also cancels notifications still waiting for donors.
export async function eraseRequesterData(tx: DbTx, userId: string): Promise<void> {
  const mine = await tx.select({ id: bloodRequests.id }).from(bloodRequests).where(eq(bloodRequests.requesterUserId, userId));
  for (const r of mine) await cancelByDedupePrefix(tx, `blood:${r.id}:`);
  const ids = mine.map((r) => r.id);
  if (ids.length) await tx.delete(bloodRequestMatches).where(inArray(bloodRequestMatches.requestId, ids));
  await tx.delete(bloodRequests).where(eq(bloodRequests.requesterUserId, userId));
}
