import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seedDemoSamples } from "../lib/db/demoSeed";
import { openDb, request } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { DEFAULT_REMINDER } from "../lib/plan/occurrences";

// Wall clock is Asia/Kolkata (+05:30), the timezone of both demo profiles.
const TODAY = "2026-12-11";
const TIMES = ["00:00:30", "11:59:00", "12:00:00", "12:01:00", "23:59:30"] as const;

type Row = Record<string, unknown> & { id: string };

const all = async (db: IDBDatabase, name: string): Promise<Row[]> =>
  (await request(db.transaction(name).objectStore(name).getAll())) as Row[];

const kolkata = (date: string, hms: string) => new Date(`${date}T${hms}+05:30`);
const dayBefore = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

// Slots are either explicit "HH:MM" or meal-relative "<relation>-<meal>" with a default reminder.
const slotInstant = (date: string, slot: string) => {
  const time = slot.includes(":") ? slot : DEFAULT_REMINDER[slot.split("-").pop() as keyof typeof DEFAULT_REMINDER];
  return Date.parse(`${date}T${time}:00+05:30`);
};

async function seededAt(hms: string) {
  vi.setSystemTime(kolkata(TODAY, hms));
  const db = await openDb(new IDBFactory());
  await new ProfileRepository(db).seedDemo();
  await seedDemoSamples(db);
  return { db, now: Date.parse(`${TODAY}T${hms}+05:30`) };
}

const countStores = async (db: IDBDatabase) => ({
  doses: (await all(db, "doseReports")).length,
  obs: (await all(db, "observations")).length,
  symptoms: (await all(db, "symptoms")).length,
  followUps: (await all(db, "followUps")).length,
  plans: (await all(db, "medicationPlans")).length,
  tasks: (await all(db, "measurementTasks")).length,
  candidates: (await all(db, "candidates")).length,
});

describe("demo seed runtime boundaries (Asia/Kolkata)", () => {
  afterEach(() => vi.useRealTimers());

  describe.each(TIMES)("wall clock %s", (hms) => {
    it("(a) no seeded reading, dose report or symptom is stamped in the future", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const { db, now } = await seededAt(hms);
      const stamps = [
        ...(await all(db, "observations")).flatMap((r) => [r.measuredAt, r.recordedAt]),
        ...(await all(db, "doseReports")).map((r) => r.loggedAt),
        ...(await all(db, "symptoms")).map((r) => r.recordedAt),
      ] as string[];
      expect(stamps.length).toBeGreaterThan(0);
      for (const s of stamps) expect(Date.parse(s)).toBeLessThanOrEqual(now);
    });

    it("(b) dose reports are only for today's slots whose time has passed, or earlier days", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const { db, now } = await seededAt(hms);
      const plans = new Map((await all(db, "medicationPlans")).map((p) => [p.id as string, p]));
      const reports = await all(db, "doseReports");
      expect(reports.length).toBeGreaterThan(0);
      for (const r of reports) {
        expect((r.date as string) <= TODAY).toBe(true);
        if (r.date === TODAY) {
          const plan = plans.get(r.planId as string);
          expect(plan, `plan for ${r.id}`).toBeDefined();
          expect(slotInstant(TODAY, r.slot as string) <= now, `slot ${r.slot} passed at ${hms}`).toBe(true);
        }
      }
    });

    it("(c) readings land on distinct local days ending today, none tomorrow", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const { db } = await seededAt(hms);
      const obs = await all(db, "observations");
      const days = (metric: string) => obs.filter((o) => o.metric === metric).map((o) => o.measuredLocalDate as string);
      const bp = days("Blood pressure");
      expect(new Set(bp).size).toBe(bp.length);
      expect([...bp].sort()).toEqual([5, 4, 3, 2, 1, 0].map((n) => dayBefore(TODAY, n)));
      for (const metric of ["Fasting blood sugar", "Pulse", "Weight"]) {
        const d = days(metric);
        expect(new Set(d).size, metric).toBe(d.length);
        expect(d.every((x) => x <= TODAY), metric).toBe(true);
      }
    });

    it("(d) follow-ups described as upcoming are after today", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const { db } = await seededAt(hms);
      const fus = await all(db, "followUps");
      expect(fus.length).toBe(1);
      for (const f of fus) expect((f.localDate as string) > TODAY, `${f.facility}: ${String(f.localDate)}`).toBe(true);
    });

    it("(e) seeding twice is idempotent", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const { db } = await seededAt(hms);
      const first = await countStores(db);
      await seedDemoSamples(db);
      expect(await countStores(db)).toEqual(first);
    });
  });

  it("seeds pending proposals, documents, local care circle entries, and emergency card into a separate Demo profile without touching the owner's profile", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(kolkata(TODAY, "12:00:00"));
    const db = await openDb(new IDBFactory());
    const repo = new ProfileRepository(db);
    const owner = await repo.create({ displayName: "Asha", relation: "Self", locale: "en-IN", timezone: "Asia/Kolkata" });
    const demo = await repo.create({ displayName: "Demo", relation: "Demo", locale: "en-IN", timezone: "Asia/Kolkata" });

    await seedDemoSamples(db, new Date(), demo.id);

    const plans = await all(db, "medicationPlans");
    const candidates = await all(db, "candidates");
    const docs = await all(db, "documents");
    const blobs = await all(db, "documentBlobs");
    const inbox = await all(db, "inbox");
    const sharing = await all(db, "sharing");
    const ownerAfter = await repo.get(owner.id);
    const demoAfter = await repo.get(demo.id);

    expect(plans.every((p) => p.profileId === demo.id)).toBe(true);
    expect(plans.length).toBeGreaterThanOrEqual(2);
    expect(candidates.some((c) => c.profileId === demo.id && c.state === "needs_review")).toBe(true);
    expect(docs.filter((d) => d.profileId === demo.id).length).toBe(2);
    expect(blobs.filter((b) => b.profileId === demo.id).length).toBe(2);
    expect(inbox.filter((i) => i.profileId === demo.id).length).toBe(1);
    expect(sharing.filter((s) => s.profileId === demo.id).length).toBe(1);
    expect(ownerAfter?.emergencyCard).toBeUndefined();
    expect(demoAfter?.emergencyCard?.bloodGroup).toBe("B+");
  });
});
