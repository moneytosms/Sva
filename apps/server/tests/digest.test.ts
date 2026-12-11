import { careLinks, consentEvents, newId, notificationOutbox, subjects, telegramLinks } from "@sva/db";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runDigest } from "../src/jobs/digest";
import { BASE_URL, createTestCtx, createTestUser, type TestCtx } from "./helpers/auth";

const NOW = new Date("2026-12-11T10:00:00.000Z"); // 15:30 in Asia/Kolkata

describe.skipIf(!BASE_URL)("digest job", () => {
  let t: TestCtx;
  let owner: string;
  let caregiver: string;
  let other: string;
  let subject: string;
  let hidden: string;
  let c1: string;
  let c2: string;
  let c3: string;

  const consent = async (userId: string, subjectId: string): Promise<string> => {
    const [c] = await t.db
      .insert(consentEvents)
      .values({
        userId,
        subjectId,
        purpose: "care_link",
        action: "granted",
        noticeVersion: "care_link.v1",
        noticeLocale: "en-IN",
        noticeHash: Buffer.from("notice"),
        channel: "web",
      })
      .returning({ id: consentEvents.id });
    return c!.id;
  };
  const link = async (userId: string, subjectId: string, scopes: string[]): Promise<string> => {
    const [l] = await t.db
      .insert(careLinks)
      .values({ subjectId, granteeUserId: userId, scopes, grantedBy: owner, consentEventId: await consent(userId, subjectId) })
      .returning({ id: careLinks.id });
    return l!.id;
  };
  const rows = () => t.db.select().from(notificationOutbox);

  beforeAll(async () => {
    t = await createTestCtx();
    owner = await createTestUser(t.db);
    caregiver = await createTestUser(t.db);
    other = await createTestUser(t.db);
    subject = newId();
    hidden = newId();
    await t.db.insert(subjects).values([
      { id: subject, ownerUserId: owner, displayName: "Asha", synthetic: true },
      { id: hidden, ownerUserId: owner, displayName: "Ravi", synthetic: true },
    ]);
    await t.db.insert(telegramLinks).values([
      { userId: caregiver, telegramUserId: 6001n, chatId: 7001n, digestTime: "08:00" },
      { userId: other, telegramUserId: 6002n, chatId: 7002n, digestTime: "18:00" },
    ]);
    c1 = await link(caregiver, subject, ["view_summary", "receive_missed_dose"]);
    c2 = await link(caregiver, hidden, ["receive_sos"]);
    c3 = await link(other, subject, ["view_summary"]);
  });
  afterAll(() => t?.close());

  it("enqueues one row per recipient, subject and local day", async () => {
    const first = await runDigest(t.db, NOW);
    expect(first.enqueued).toBe(1);
    const [row] = await rows();
    expect(row).toMatchObject({ channel: "telegram", recipientUserId: caregiver, subjectId: subject, template: "daily_digest", priority: 5 });
    expect(row!.params).toEqual({ subjectId: subject, date: "2026-12-11" });
    expect(row!.dedupeKey).toBe(`digest:${caregiver}:${subject}:2026-12-11:telegram`);

    // A second run in the same minute adds nothing.
    expect((await runDigest(t.db, new Date(NOW.getTime() + 60_000))).enqueued).toBe(0);
    expect(await rows()).toHaveLength(1);

    // The next local day is a new row, and the 18:00 digest is not due yet.
    expect((await runDigest(t.db, new Date(NOW.getTime() + 86_400_000))).enqueued).toBe(1);
    expect(await rows()).toHaveLength(2);

    // The other caregiver's 18:00 digest on 2026-12-12 is the only row still missing.
    expect((await runDigest(t.db, new Date("2026-12-12T12:40:00.000Z"))).enqueued).toBe(1);
    expect(await rows()).toHaveLength(3);
  });

  it("skips a muted recipient, a revoked link and a subject without view_summary", async () => {
    await t.db.delete(notificationOutbox);
    await t.db.update(telegramLinks).set({ mutedUntil: new Date(NOW.getTime() + 3_600_000) }).where(eq(telegramLinks.userId, caregiver));
    expect((await runDigest(t.db, NOW)).enqueued).toBe(0);
    await t.db.update(telegramLinks).set({ mutedUntil: null }).where(eq(telegramLinks.userId, caregiver));

    await t.db.update(careLinks).set({ status: "revoked", revokedAt: NOW }).where(eq(careLinks.id, c1));
    expect((await runDigest(t.db, NOW)).enqueued).toBe(0);
    await t.db.update(careLinks).set({ status: "active", revokedAt: null }).where(eq(careLinks.id, c1));

    // Only a receive_sos row is not enough, and an erased subject is skipped.
    expect(await rows()).toHaveLength(0);
    await t.db.update(subjects).set({ erasedAt: NOW }).where(eq(subjects.id, subject));
    expect((await runDigest(t.db, NOW)).enqueued).toBe(0);
    await t.db.update(subjects).set({ erasedAt: null }).where(eq(subjects.id, subject));
  });

  it("skips an unlinked Telegram identity", async () => {
    await t.db.delete(notificationOutbox);
    await t.db
      .update(telegramLinks)
      .set({ unlinkedAt: NOW })
      .where(and(eq(telegramLinks.userId, caregiver), eq(telegramLinks.telegramUserId, 6001n)));
    expect((await runDigest(t.db, NOW)).enqueued).toBe(0);
    await t.db.update(telegramLinks).set({ unlinkedAt: null }).where(eq(telegramLinks.userId, caregiver));
    expect((await runDigest(t.db, NOW)).enqueued).toBe(1);
    expect(c2 && c3).toBeTruthy();
  });
});
