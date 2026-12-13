import { donorGroupsFor, type AboRhGroup, type TransfusionComponent } from "@sva/contracts";
import { bloodRequestMatches, bloodRequests, donorProfiles, pushSubscriptions, telegramLinks, user, type Db } from "@sva/db";
import { and, asc, eq, inArray, isNull, lte, ne, notInArray, or, sql } from "drizzle-orm";
import { audit } from "../audit";
import type { DbTx } from "../dbtx";
import { enqueue } from "../notify/outbox";
import { nextEligibleDate, todayIst } from "../services/donor";

// Columns used: see services/blood.ts. Matching rules: SPEC 4.4 F-BLD-3, ADR 0013. A donor with no linked
// channel is still matched and sees the request in the app (Donor requests); only the alert is skipped (#446).
export const BATCH_SIZE = 10;
export const BATCH_GAP_MS = 15 * 60_000;
export const MAX_NOTIFIED = 50;
export const MAX_PER_DONOR_24H = 3;
const DAY = 24 * 3_600_000;
const IST_MS = 5.5 * 3_600_000;

type Ch = "push" | "telegram";
export interface Candidate {
  userId: string;
  bloodGroup: string;
  sex: string;
  lastDonationDate: string | null;
  quietStart: string | null;
  quietEnd: string | null;
  // Flags the donor allowed, already narrowed to channels they are actually linked on.
  channels: Ch[];
  last24h: number;
  last7d: number;
}

const mins = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Quiet hours are Asia/Kolkata wall-clock and may wrap midnight (22:00 to 06:00).
export function inQuietHours(start: string | null, end: string | null, now: Date): boolean {
  if (!start || !end) return false;
  const m = Math.floor(((now.getTime() + IST_MS) % DAY) / 60_000);
  const s = mins(start);
  const e = mins(end);
  if (s === e) return false;
  return s < e ? m >= s && m < e : m >= s || m < e;
}

// Pure selection: exact group first, then narrower compatible groups (table order), then donors who can get
// an alert, then fewest notifications in the last 7 days, then donor id.
export function selectDonors(req: { bloodGroup: string; component: string }, cands: readonly Candidate[], now: Date, limit: number): Candidate[] {
  const groups = donorGroupsFor(req.bloodGroup as AboRhGroup, req.component as TransfusionComponent);
  const today = todayIst(now);
  return cands
    .filter((c) => {
      if (!groups.includes(c.bloodGroup as AboRhGroup)) return false;
      const next = nextEligibleDate(c.lastDonationDate, c.sex === "male" || c.sex === "female" ? c.sex : "other");
      if (next && next > today) return false;
      if (inQuietHours(c.quietStart, c.quietEnd, now)) return false;
      return c.last24h < MAX_PER_DONOR_24H;
    })
    .sort(
      (x, y) =>
        groups.indexOf(x.bloodGroup as AboRhGroup) - groups.indexOf(y.bloodGroup as AboRhGroup) ||
        Number(y.channels.length > 0) - Number(x.channels.length > 0) ||
        x.last7d - y.last7d ||
        (x.userId < y.userId ? -1 : x.userId > y.userId ? 1 : 0),
    )
    .slice(0, limit);
}

async function candidatesFor(tx: DbTx, req: typeof bloodRequests.$inferSelect, now: Date): Promise<Candidate[]> {
  const groups = donorGroupsFor(req.bloodGroup as AboRhGroup, req.component as TransfusionComponent);
  const already = tx.select({ id: bloodRequestMatches.donorUserId }).from(bloodRequestMatches).where(eq(bloodRequestMatches.requestId, req.id));
  const rows = await tx
    .select({
      userId: donorProfiles.userId,
      bloodGroup: donorProfiles.bloodGroup,
      sex: donorProfiles.sexAtBirth,
      lastDonationDate: donorProfiles.lastDonationDate,
      quietStart: donorProfiles.quietStart,
      quietEnd: donorProfiles.quietEnd,
      flags: donorProfiles.channels,
    })
    .from(donorProfiles)
    .innerJoin(user, eq(user.id, donorProfiles.userId))
    .where(
      and(
        isNull(donorProfiles.withdrawnAt),
        eq(donorProfiles.available, true),
        eq(donorProfiles.districtCode, req.districtCode),
        inArray(donorProfiles.bloodGroup, [...groups]),
        ne(donorProfiles.userId, req.requesterUserId),
        notInArray(donorProfiles.userId, already),
        isNull(user.deletedAt),
        or(isNull(user.banned), eq(user.banned, false)),
      ),
    );
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.userId);
  const [pushes, tgs, recent] = await Promise.all([
    tx.selectDistinct({ id: pushSubscriptions.userId }).from(pushSubscriptions).where(and(inArray(pushSubscriptions.userId, ids), isNull(pushSubscriptions.revokedAt))),
    tx.select({ id: telegramLinks.userId }).from(telegramLinks).where(and(inArray(telegramLinks.userId, ids), isNull(telegramLinks.unlinkedAt))),
    tx
      .select({
        id: bloodRequestMatches.donorUserId,
        d1: sql<number>`count(*) filter (where ${bloodRequestMatches.notifiedAt} > ${new Date(now.getTime() - DAY)})`.mapWith(Number),
        d7: sql<number>`count(*)`.mapWith(Number),
      })
      .from(bloodRequestMatches)
      .where(and(inArray(bloodRequestMatches.donorUserId, ids), sql`${bloodRequestMatches.notifiedAt} > ${new Date(now.getTime() - 7 * DAY)}`))
      .groupBy(bloodRequestMatches.donorUserId),
  ]);
  const hasPush = new Set(pushes.map((x) => x.id));
  const hasTg = new Set(tgs.map((x) => x.id));
  const rec = new Map(recent.map((x) => [x.id, x]));
  return rows.map((r) => ({
    userId: r.userId,
    bloodGroup: r.bloodGroup,
    sex: r.sex,
    lastDonationDate: r.lastDonationDate,
    quietStart: r.quietStart,
    quietEnd: r.quietEnd,
    channels: (["push", "telegram"] as const).filter((c) => r.flags.includes(c) && (c === "push" ? hasPush : hasTg).has(r.userId)),
    last24h: rec.get(r.userId)?.d1 ?? 0,
    last7d: rec.get(r.userId)?.d7 ?? 0,
  }));
}

// One batch for one request, in the caller's transaction. Returns how many donors were notified.
async function notifyBatch(tx: DbTx, req: typeof bloodRequests.$inferSelect, now: Date): Promise<number> {
  const [st] = await tx
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      accepted: sql<number>`count(*) filter (where ${bloodRequestMatches.status} = 'accepted')`.mapWith(Number),
      lastAt: sql<Date | null>`max(${bloodRequestMatches.notifiedAt})`.mapWith((v: string | null) => (v ? new Date(v) : null)),
      batch: sql<number>`coalesce(max(${bloodRequestMatches.batch}), 0)`.mapWith(Number),
    })
    .from(bloodRequestMatches)
    .where(eq(bloodRequestMatches.requestId, req.id));
  if (st!.accepted >= req.units || st!.total >= MAX_NOTIFIED) return 0;
  if (st!.lastAt && now.getTime() - st!.lastAt.getTime() < BATCH_GAP_MS) return 0;
  const picked = selectDonors(req, await candidatesFor(tx, req, now), now, Math.min(BATCH_SIZE, MAX_NOTIFIED - st!.total));
  if (picked.length === 0) return 0;
  const batch = st!.batch + 1;
  for (const d of picked) {
    await tx.insert(bloodRequestMatches).values({ requestId: req.id, donorUserId: d.userId, status: "notified", batch, notifiedAt: now });
    // In-app only: the match row is enough for Donor requests; there is nothing to send.
    if (d.channels.length === 0) continue;
    // One channel per donor keeps the dedupe key exactly blood:<requestId>:<donorUserId>.
    await enqueue(
      tx,
      {
        channel: d.channels[0]!,
        recipientUserId: d.userId,
        template: "blood_request",
        // No hospital, patient name or phone ever goes into the outbox.
        params: { group: req.bloodGroup, component: req.component.replace("_", " "), units: req.units, district: req.districtCode, requestId: req.id },
        dedupeKey: `blood:${req.id}:${d.userId}`,
        priority: 3,
      },
      now,
    );
  }
  await tx.update(bloodRequests).set({ notifiedCount: st!.total + picked.length }).where(eq(bloodRequests.id, req.id));
  await audit(tx, { actorUserId: null, actorRole: null, action: "blood_request.match", outcome: "ok", resourceType: "blood_request", resourceId: req.id, meta: { count: picked.length, batch } });
  return picked.length;
}

// Idempotent for a fixed clock: a second run at the same instant is inside the 15 minute gap.
export async function runBloodMatchTick(db: Db, now: Date): Promise<{ expired: number; notified: number }> {
  const expired = await db.transaction(async (tx) => {
    const gone = await tx
      .update(bloodRequests)
      .set({ status: "expired" })
      .where(and(eq(bloodRequests.status, "open"), lte(bloodRequests.expiresAt, now)))
      .returning({ id: bloodRequests.id });
    if (gone.length === 0) return 0;
    const ids = gone.map((g) => g.id);
    await tx.update(bloodRequestMatches).set({ status: "expired" }).where(and(inArray(bloodRequestMatches.requestId, ids), eq(bloodRequestMatches.status, "notified")));
    for (const g of gone) {
      await audit(tx, { actorUserId: null, actorRole: null, action: "blood_request.expire", outcome: "ok", resourceType: "blood_request", resourceId: g.id });
    }
    return gone.length;
  });
  const open = await db.select({ id: bloodRequests.id }).from(bloodRequests).where(eq(bloodRequests.status, "open")).orderBy(asc(bloodRequests.createdAt), asc(bloodRequests.id));
  let notified = 0;
  for (const o of open) {
    // The row lock stops a concurrent tick or a close from interleaving with this batch.
    notified += await db.transaction(async (tx) => {
      const [req] = await tx.select().from(bloodRequests).where(eq(bloodRequests.id, o.id)).for("update").limit(1);
      if (!req || req.status !== "open" || req.expiresAt <= now) return 0;
      return notifyBatch(tx, req, now);
    });
  }
  return { expired, notified };
}
