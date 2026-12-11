import { DONOR_NOTICE_VERSION, type PutDonorRequest } from "@sva/contracts";
import { bloodRequestMatches, consentEvents, donationLogs, donorProfiles } from "@sva/db";
import { and, desc, eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { audit } from "../audit";
import { assertCan } from "../authz/can";
import type { DbTx } from "../dbtx";
import { AppError } from "../errors";
import type { Actor } from "./care";

// Columns used: donor_profiles(user_id, blood_group, district_code, sex_at_birth,
// last_donation_date, available, channels, quiet_start, quiet_end, consent_event_id,
// opted_in_at, withdrawn_at); donation_logs(id, user_id, donated_on);
// consent_events(purpose "donor_listing"); blood_request_matches(donor_user_id).
// Contact (phone, name) is not stored here; it comes from the account at reveal time.

type Put = z.infer<typeof PutDonorRequest>;
type Sex = "female" | "male" | "other";
const PURPOSE = "donor_listing";
const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const base = (a: Actor) => ({ actorUserId: a.user.id, actorRole: a.user.role, requestId: a.requestId ?? null, ipHash: a.ipHash ?? null });

// Date-only today in Asia/Kolkata (never a UTC midnight conversion).
export const todayIst = (now: Date): string => new Date(now.getTime() + IST_MS).toISOString().slice(0, 10);

// NSBC 2022 whole-blood intervals: 90 days men, 120 days women. "other" has no defined
// interval, so it takes the longer one (docs/decisions.md).
export function nextEligibleDate(last: string | null, sex: Sex): string | null {
  if (!last) return null;
  const t = Date.parse(`${last}T00:00:00Z`) + (sex === "male" ? 90 : 120) * DAY_MS;
  return new Date(t).toISOString().slice(0, 10);
}

export async function eraseDonorData(tx: DbTx, userId: string): Promise<void> {
  await tx.delete(bloodRequestMatches).where(eq(bloodRequestMatches.donorUserId, userId));
  await tx.delete(donationLogs).where(eq(donationLogs.userId, userId));
  await tx.delete(donorProfiles).where(eq(donorProfiles.userId, userId));
}

async function lockedProfile(tx: DbTx, userId: string) {
  const [p] = await tx.select().from(donorProfiles).where(eq(donorProfiles.userId, userId)).for("update").limit(1);
  if (!p) throw new AppError("NOT_FOUND", "Not found.");
  return p;
}

export async function putDonor(tx: DbTx, a: Actor, b: Put, now: Date = new Date()): Promise<void> {
  await assertCan(tx, a.user, "donor.manage");
  if (b.lastDonationDate && b.lastDonationDate > todayIst(now)) throw new AppError("INVALID_INPUT", "The donation date cannot be in the future.");
  const uid = a.user.id;
  const [prev] = await tx
    .select({ consentEventId: donorProfiles.consentEventId, version: consentEvents.noticeVersion })
    .from(donorProfiles)
    .innerJoin(consentEvents, eq(consentEvents.id, donorProfiles.consentEventId))
    .where(eq(donorProfiles.userId, uid))
    .for("update", { of: donorProfiles })
    .limit(1);
  // A replace under the same notice version keeps its consent proof; a new version appends one.
  let consentEventId = prev?.version === DONOR_NOTICE_VERSION ? prev.consentEventId : null;
  if (!consentEventId) {
    const [c] = await tx
      .insert(consentEvents)
      .values({
        userId: uid,
        purpose: PURPOSE,
        action: "granted",
        noticeVersion: b.consent.noticeVersion,
        noticeLocale: b.consent.noticeLocale,
        noticeHash: createHash("sha256").update(b.consent.noticeVersion).digest(),
        channel: "web",
        recordedAt: now,
      })
      .returning({ id: consentEvents.id });
    consentEventId = c!.id;
  }
  const vals = {
    bloodGroup: b.bloodGroup,
    districtCode: b.district,
    sexAtBirth: b.sexAtBirth,
    lastDonationDate: b.lastDonationDate,
    available: b.available,
    channels: b.channels,
    quietStart: b.quietStart,
    quietEnd: b.quietEnd,
    consentEventId,
    withdrawnAt: null,
  };
  await tx.insert(donorProfiles).values({ userId: uid, ...vals }).onConflictDoUpdate({ target: donorProfiles.userId, set: vals });
  await audit(tx, { ...base(a), action: "donor.put", outcome: "ok", resourceType: "donor_profile", resourceId: uid });
}

const asSex = (v: string): Sex => (v === "male" || v === "female" ? v : "other");

export async function getDonor(tx: DbTx, a: Actor) {
  await assertCan(tx, a.user, "donor.manage");
  const [p] = await tx.select().from(donorProfiles).where(eq(donorProfiles.userId, a.user.id)).limit(1);
  if (!p) throw new AppError("NOT_FOUND", "Not found.");
  const logs = await tx
    .select({ id: donationLogs.id, date: donationLogs.donatedOn })
    .from(donationLogs)
    .where(eq(donationLogs.userId, a.user.id))
    .orderBy(desc(donationLogs.donatedOn));
  return {
    profile: {
      bloodGroup: p.bloodGroup,
      district: p.districtCode,
      sexAtBirth: p.sexAtBirth,
      lastDonationDate: p.lastDonationDate,
      available: p.available,
      channels: p.channels,
      quietStart: p.quietStart?.slice(0, 5) ?? null,
      quietEnd: p.quietEnd?.slice(0, 5) ?? null,
      optedInAt: p.optedInAt.toISOString(),
      donationCount: logs.length,
    },
    nextEligibleDate: nextEligibleDate(p.lastDonationDate, asSex(p.sexAtBirth)),
    donations: logs,
  };
}

// The profile row is locked so two concurrent logs of the same date store one row.
export async function logDonation(tx: DbTx, a: Actor, date: string, now: Date = new Date()): Promise<{ entry: { id: string; date: string }; created: boolean }> {
  await assertCan(tx, a.user, "donor.manage");
  if (date > todayIst(now)) throw new AppError("INVALID_INPUT", "The donation date cannot be in the future.");
  const p = await lockedProfile(tx, a.user.id);
  const [dup] = await tx
    .select({ id: donationLogs.id })
    .from(donationLogs)
    .where(and(eq(donationLogs.userId, a.user.id), eq(donationLogs.donatedOn, date)))
    .limit(1);
  if (dup) return { entry: { id: dup.id, date }, created: false };
  const [row] = await tx.insert(donationLogs).values({ userId: a.user.id, donatedOn: date }).returning({ id: donationLogs.id });
  if (!p.lastDonationDate || p.lastDonationDate < date) {
    await tx.update(donorProfiles).set({ lastDonationDate: date }).where(eq(donorProfiles.userId, a.user.id));
  }
  await audit(tx, { ...base(a), action: "donor.log", outcome: "ok", resourceType: "donation_log", resourceId: row!.id });
  return { entry: { id: row!.id, date }, created: true };
}

export async function deleteDonation(tx: DbTx, a: Actor, id: string): Promise<void> {
  await assertCan(tx, a.user, "donor.manage");
  const gone = await tx
    .delete(donationLogs)
    .where(and(eq(donationLogs.id, id), eq(donationLogs.userId, a.user.id)))
    .returning({ id: donationLogs.id });
  if (gone.length === 0) throw new AppError("NOT_FOUND", "Not found.");
  await audit(tx, { ...base(a), action: "donor.unlog", outcome: "ok", resourceType: "donation_log", resourceId: id });
}

// One transaction: withdrawn consent event (append-only), then the data, then the audit row.
export async function withdrawDonor(tx: DbTx, a: Actor, now: Date = new Date()): Promise<void> {
  await assertCan(tx, a.user, "donor.manage");
  const p = await lockedProfile(tx, a.user.id);
  const [c] = await tx.select().from(consentEvents).where(eq(consentEvents.id, p.consentEventId)).limit(1);
  await tx.insert(consentEvents).values({
    userId: a.user.id,
    purpose: PURPOSE,
    action: "withdrawn",
    noticeVersion: c!.noticeVersion,
    noticeLocale: c!.noticeLocale,
    noticeHash: c!.noticeHash,
    channel: "web",
    recordedAt: now,
  });
  await eraseDonorData(tx, a.user.id);
  await audit(tx, { ...base(a), action: "donor.withdraw", outcome: "ok", resourceType: "donor_profile", resourceId: a.user.id });
}
