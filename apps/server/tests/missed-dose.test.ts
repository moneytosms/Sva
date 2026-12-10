import { careLinks, doseEvents, doseSchedules, newId, notificationOutbox, pushSubscriptions, subjects, telegramLinks } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthUser } from "../src/auth/middleware";
import { startJobs } from "../src/jobs";
import { registerMissedDoseVars, runMissedDoseScan } from "../src/jobs/missedDose";
import { scheduledJobs } from "../src/notify/scheduler";
import { renderTemplate, resolveVars } from "../src/notify/templates";
import { acceptInvite, createInvite, type Actor } from "../src/services/care";
import { BASE_URL, SECRET, createTestCtx, createTestUser, type TestCtx } from "./helpers/auth";

// 2030-01-01 is a Tuesday. 20:59, 21:00 and 21:05 in Asia/Kolkata (UTC+05:30).
const AT_2059 = new Date("2030-01-01T15:29:00.000Z");
const AT_2100 = new Date("2030-01-01T15:30:00.000Z");
const AT_2105 = new Date("2030-01-01T15:35:00.000Z");
const DATE = "2030-01-01";

// Synthetic label, easy to grep for: it must never reach outbox params or rendered text.
const MED = "Synthmedol";
const DEDUPE = /^missed:[0-9a-f-]{36}:[0-9a-f]{32}:[0-9a-f-]{36}:(push|telegram)$/;

const asUser = (id: string, role: "user" | "admin" = "user"): AuthUser => ({ id, email: `${id}@example.test`, name: null, role, locale: null, timezone: null });
const asActor = (id: string): Actor => ({ user: asUser(id) });
const isoToday = ((new Date(AT_2100).getUTCDay() + 6) % 7) + 1;

let seq = 0;

describe.skipIf(!BASE_URL)("missed-dose scan", () => {
  let t: TestCtx;
  let unregister: () => void;

  beforeAll(async () => {
    t = await createTestCtx();
    unregister = registerMissedDoseVars();
  });
  afterAll(async () => {
    unregister?.();
    await t?.close();
  });

  type Caregiver = { scopes: ("receive_missed_dose" | "view_summary")[]; channel: "push" | "telegram" | null; revoked?: boolean };

  // Builds one subject with one schedule and the caregivers described. Returns ids the
  // assertions need; every subject is independent so tests do not see each other's rows.
  async function subjectWith(
    schedule: Partial<typeof doseSchedules.$inferInsert> = {},
    caregivers: Caregiver[] = [],
  ): Promise<{ subjectId: string; owner: string; caregiverIds: string[] }> {
    const owner = await createTestUser(t.db);
    const subjectId = newId();
    await t.db.insert(subjects).values({ id: subjectId, ownerUserId: owner, displayName: "Amma", synthetic: true });
    await t.db.insert(doseSchedules).values({
      subjectId,
      planKey: "p1",
      medicineLabel: MED,
      slotKey: "evening",
      remindAtLocal: "20:00",
      timezone: "Asia/Kolkata",
      delayMinutes: 60,
      daysOfWeek: null,
      muted: false,
      ...schedule,
    });
    const caregiverIds: string[] = [];
    for (const c of caregivers) {
      const cg = await createTestUser(t.db);
      caregiverIds.push(cg);
      const inv = await t.db.transaction((tx) => createInvite(tx, asActor(owner), SECRET, { subjectId, scopes: c.scopes }));
      const link = await acceptInvite(t.db, asActor(cg), SECRET, inv.token);
      if (c.revoked) await t.db.update(careLinks).set({ status: "revoked", revokedAt: new Date() }).where(eq(careLinks.id, link.id));
      seq += 1;
      if (c.channel === "push") {
        await t.db.insert(pushSubscriptions).values({ userId: cg, endpoint: `https://push.example.test/${newId()}`, p256dh: "p", auth: "a", platform: "android" });
      }
      if (c.channel === "telegram") {
        await t.db.insert(telegramLinks).values({ userId: cg, telegramUserId: BigInt(900000000 + seq), chatId: BigInt(900000000 + seq) });
      }
    }
    return { subjectId, owner, caregiverIds };
  }

  const rowsOf = (subjectId: string) => t.db.select().from(notificationOutbox).where(eq(notificationOutbox.subjectId, subjectId));

  it("enqueues nothing at 20:59 local and one row per channel at 21:00", async () => {
    const s = await subjectWith({}, [
      { scopes: ["receive_missed_dose"], channel: "push" },
      { scopes: ["receive_missed_dose"], channel: "telegram" },
    ]);
    await runMissedDoseScan(t.db, AT_2059);
    expect(await rowsOf(s.subjectId)).toHaveLength(0);
    // First test in the file, so this scan only sees this subject.
    expect(await runMissedDoseScan(t.db, AT_2100)).toEqual({ enqueued: 2 });
    const rows = await rowsOf(s.subjectId);
    expect(rows.map((r) => r.channel).sort()).toEqual(["push", "telegram"]);
  });

  it("does not duplicate rows on a repeated scan", async () => {
    const s = await subjectWith({}, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    expect(await rowsOf(s.subjectId)).toHaveLength(1);
    await runMissedDoseScan(t.db, AT_2105);
    await runMissedDoseScan(t.db, AT_2100);
    expect(await rowsOf(s.subjectId)).toHaveLength(1);
  });

  it("uses the template, exact params and the dedupe key format", async () => {
    const s = await subjectWith({}, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    const [row] = await rowsOf(s.subjectId);
    expect(row!.template).toBe("missed_dose");
    expect(row!.params).toEqual({ subjectId: s.subjectId, slotId: "evening", date: DATE });
    expect(row!.dedupeKey).toMatch(DEDUPE);
    expect(row!.dedupeKey.startsWith(`missed:${s.subjectId}:`)).toBe(true);
    expect(row!.dedupeKey.endsWith(`:${s.caregiverIds[0]}:push`)).toBe(true);
    expect(JSON.stringify(row!.params)).not.toContain(MED);
  });

  it("never enqueues once the dose is taken or skipped", async () => {
    for (const status of ["taken", "skipped"] as const) {
      const s = await subjectWith({}, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
      await t.db.insert(doseEvents).values({
        subjectId: s.subjectId,
        occurrenceId: `occ-${status}`,
        planKey: "p1",
        slotKey: "evening",
        localDate: DATE,
        status,
        reportedAt: new Date(AT_2059),
      });
      await runMissedDoseScan(t.db, AT_2100);
      await runMissedDoseScan(t.db, AT_2105);
      expect([status, await rowsOf(s.subjectId)]).toEqual([status, []]);
    }
  });

  it("never enqueues for a muted schedule", async () => {
    const s = await subjectWith({ muted: true }, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    await runMissedDoseScan(t.db, AT_2105);
    expect(await rowsOf(s.subjectId)).toHaveLength(0);
  });

  it("only active receive_missed_dose links with an active channel get rows", async () => {
    const s = await subjectWith({}, [
      { scopes: ["view_summary"], channel: "push" },
      { scopes: ["receive_missed_dose"], channel: null },
      { scopes: ["receive_missed_dose"], channel: "push", revoked: true },
      { scopes: ["receive_missed_dose"], channel: "push" },
    ]);
    await runMissedDoseScan(t.db, AT_2100);
    const rows = await rowsOf(s.subjectId);
    expect(rows.map((r) => r.recipientUserId)).toEqual([s.caregiverIds[3]]);
  });

  it("the vars loader gives name and time only, with no medicine label", async () => {
    const s = await subjectWith({}, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    const [row] = await rowsOf(s.subjectId);
    const vars = await resolveVars(t.db, {
      template: "missed_dose",
      params: row!.params as Record<string, string>,
      recipientUserId: row!.recipientUserId,
      subjectId: row!.subjectId,
      locale: "en",
    });
    expect(vars).toEqual({ name: "Amma", time: "20:00" });
    const { title, body } = renderTemplate("missed_dose", "en", vars);
    expect(`${title} ${body}`).toContain("Amma");
    expect(`${title} ${body}`).toContain("20:00");
    expect(`${title} ${body}`).not.toContain(MED);
    expect(`${title} ${body}`.toLowerCase()).not.toContain("missed");
  });

  it("honours daysOfWeek in the schedule's timezone", async () => {
    const other = (isoToday % 7) + 1;
    const off = await subjectWith({ daysOfWeek: [other] }, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    const on = await subjectWith({ daysOfWeek: [isoToday] }, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    expect(await rowsOf(off.subjectId)).toHaveLength(0);
    expect(await rowsOf(on.subjectId)).toHaveLength(1);
  });

  it("does not fire for a schedule that is still before its delay window", async () => {
    const s = await subjectWith({ remindAtLocal: "21:30" }, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await runMissedDoseScan(t.db, AT_2100);
    expect(await rowsOf(s.subjectId)).toHaveLength(0);
    // 22:30 in Asia/Kolkata is 60 minutes after the 21:30 reminder.
    await runMissedDoseScan(t.db, new Date("2030-01-01T17:00:00.000Z"));
    expect(await rowsOf(s.subjectId)).toHaveLength(1);
  });

  it("skips erased subjects", async () => {
    const s = await subjectWith({}, [{ scopes: ["receive_missed_dose"], channel: "push" }]);
    await t.db.update(subjects).set({ erasedAt: new Date() }).where(eq(subjects.id, s.subjectId));
    await runMissedDoseScan(t.db, AT_2100);
    expect(await rowsOf(s.subjectId)).toHaveLength(0);
  });

  it("registers missed_dose via startJobs without throwing", () => {
    expect(() => startJobs(t.db)).not.toThrow();
    expect(scheduledJobs().some((j) => j.name === "missed_dose")).toBe(true);
  });
});
