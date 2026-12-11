import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import type { StoredReport } from "../lib/db/doses";
import { openDb, request, transact } from "../lib/db/idb";
import type { MedicationPlan } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { RefillRepository, type RefillRecord } from "../lib/db/refills";
import { MESSAGES } from "../lib/i18n/all";
import { computeRefillStatus, countTakenSince, dailyUsage } from "../lib/plan/refill";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [MEERA, ARJUN] = TWO_PROFILES.map((p) => p.id);
const CAND = "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10";
const OTHER_PROFILE_CAND = "cccccccc-0b7d-4e57-9a43-3c5f1d2b8e10";
const SUPERSEDED_CAND = "bbbbbbbb-0b7d-4e57-9a43-3c5f1d2b8e10";
const COUNTED = "2026-12-01T06:00:00.000Z";

const daily: MedicationPlan = {
  id: `${CAND}:v1`,
  profileId: MEERA,
  candidateId: CAND,
  candidateVersion: 1,
  consultationId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c99",
  transcriptRevision: 2,
  nameRaw: "metformin",
  strength: { value: 500, unit: "mg", raw: "500 mg" },
  dose: { value: 1, unit: "tablet", raw: "1 tablet" },
  frequency: "daily",
  weekday: null,
  mealTiming: { relation: "after", meal: "breakfast" },
  explicitTimes: null,
  startDate: null,
  endDate: null,
  status: "active",
  verification: { method: "prescription_checked", verifiedAt: "2026-11-30T04:00:00Z", attestedFields: [] },
  provenance: { transcriptRetained: true, quotes: [] },
  createdAt: "2026-11-30T04:00:00Z",
};
const twice: MedicationPlan = { ...daily, frequency: "twice_daily", mealTiming: null, explicitTimes: ["08:00", "20:00"] };
const weekly: MedicationPlan = { ...daily, frequency: "weekly", weekday: "mon" };

const rec = (count: number, p: MedicationPlan = daily): RefillRecord => ({ id: p.candidateId, profileId: p.profileId, candidateId: p.candidateId, count, unit: p.dose.unit, countedAt: COUNTED });
const taken = (day: number, slot = "after-breakfast", over: Partial<StoredReport> = {}): StoredReport => ({
  id: `${daily.id}:2026-12-0${day}:${slot}`,
  profileId: MEERA,
  planId: daily.id,
  date: `2026-12-0${day}`,
  slot,
  status: "taken",
  loggedAt: `2026-12-0${day}T09:00:00.000Z`,
  selfReported: true,
  source: "manual",
  ...over,
});

describe("computeRefillStatus", () => {
  it("never nudges when the quantity is unknown", () => {
    expect(computeRefillStatus(daily, null, [taken(2)])).toEqual({ known: false, shouldNudge: false });
  });
  it("daily: 6 on hand is calm, 2 taken after the count brings it to 4 days", () => {
    expect(dailyUsage(daily)).toBe(1);
    expect(computeRefillStatus(daily, rec(6), [])).toMatchObject({ known: true, remaining: 6, daysLeft: 6, shouldNudge: false, unit: "tablet" });
    expect(computeRefillStatus(daily, rec(6), [taken(2), taken(3)])).toMatchObject({ remaining: 4, daysLeft: 4, shouldNudge: true });
  });
  it("twice daily: 9 nudges, 10 does not", () => {
    expect(dailyUsage(twice)).toBe(2);
    expect(computeRefillStatus(twice, rec(9, twice), [])).toMatchObject({ daysLeft: 4.5, shouldNudge: true });
    expect(computeRefillStatus(twice, rec(10, twice), [])).toMatchObject({ daysLeft: 5, shouldNudge: false });
  });
  it("weekly: 1 is 7 days, 0 nudges", () => {
    expect(dailyUsage(weekly)).toBeCloseTo(1 / 7);
    expect(computeRefillStatus(weekly, rec(1, weekly), [])).toMatchObject({ daysLeft: 7, shouldNudge: false });
    expect(computeRefillStatus(weekly, rec(0, weekly), [])).toMatchObject({ daysLeft: 0, shouldNudge: true });
  });
  it("an unusable schedule gives no estimate and no nudge", () => {
    const none = { ...daily, mealTiming: null };
    expect(dailyUsage(none)).toBe(0);
    expect(computeRefillStatus(none, rec(1), [])).toMatchObject({ known: true, shouldNudge: false });
  });
  it("remaining never goes below zero", () => {
    expect(computeRefillStatus(daily, rec(1), [taken(2), taken(3), taken(4)])).toMatchObject({ remaining: 0, daysLeft: 0, shouldNudge: true });
  });
  it("decrements by the dose value", () => {
    const two = { ...daily, dose: { value: 2, unit: "tablet", raw: "2 tablets" } };
    expect(computeRefillStatus(two, rec(10, two), [taken(2)])).toMatchObject({ remaining: 8, daysLeft: 4 });
  });
});

describe("countTakenSince", () => {
  it("ignores skipped reports and reports logged at or before the count", () => {
    const rs = [taken(2, "after-breakfast", { status: "skipped" }), taken(1, "a", { loggedAt: COUNTED }), taken(1, "b", { loggedAt: "2026-12-01T05:00:00.000Z" }), taken(3)];
    expect(countTakenSince(CAND, COUNTED, rs)).toBe(1);
  });
  it("counts a corrected plan's carried duplicate once", () => {
    const v2 = `${CAND}:v2`;
    const carried = taken(2, "after-breakfast", { id: `${v2}:2026-12-02:after-breakfast`, planId: v2, carriedFrom: `${CAND}:v1` });
    expect(countTakenSince(CAND, COUNTED, [taken(2), carried])).toBe(1);
    expect(countTakenSince(CAND, COUNTED, [taken(2), { ...carried, carriedFrom: undefined }])).toBe(1);
  });
  it("ignores other medicines", () => {
    expect(countTakenSince(CAND, COUNTED, [taken(2, "after-breakfast", { planId: `${OTHER_PROFILE_CAND}:v1` })])).toBe(0);
  });
});

async function setup(now = "2026-12-01T06:00:00Z") {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  await profiles.setActive(MEERA);
  const put = (store: "medicationPlans" | "doseReports" | "refills", row: unknown) =>
    transact(db, [store], "readwrite", async (t) => void (await request(t.objectStore(store).put(row))));
  await put("medicationPlans", daily);
  await put("medicationPlans", { ...daily, id: `${SUPERSEDED_CAND}:v1`, candidateId: SUPERSEDED_CAND, status: "superseded" });
  await put("medicationPlans", { ...daily, id: `${OTHER_PROFILE_CAND}:v1`, candidateId: OTHER_PROFILE_CAND, profileId: ARJUN });
  return { db, put, repo: new RefillRepository(db, () => new Date(now)) };
}

describe("RefillRepository", () => {
  it("sets, updates and lists a count with the plan's own unit", async () => {
    const { repo } = await setup();
    expect(await repo.setCount(MEERA, CAND, 12)).toMatchObject({ profileId: MEERA, candidateId: CAND, count: 12, unit: "tablet", countedAt: COUNTED });
    await repo.setCount(MEERA, CAND, 7);
    const rows = await repo.list(MEERA);
    expect(rows).toHaveLength(1);
    expect(rows[0].count).toBe(7);
  });
  it("rejects a profile that is not the active one", async () => {
    const { repo } = await setup();
    await expect(repo.setCount(ARJUN, OTHER_PROFILE_CAND, 5)).rejects.toThrow();
    expect(await repo.list(ARJUN)).toEqual([]);
  });
  it("rejects another profile's plan, a superseded plan, an unknown plan and bad counts", async () => {
    const { repo } = await setup();
    await expect(repo.setCount(MEERA, OTHER_PROFILE_CAND, 5)).rejects.toThrow();
    await expect(repo.setCount(MEERA, SUPERSEDED_CAND, 5)).rejects.toThrow();
    await expect(repo.setCount(MEERA, "dddddddd-0b7d-4e57-9a43-3c5f1d2b8e10", 5)).rejects.toThrow();
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) await expect(repo.setCount(MEERA, CAND, bad)).rejects.toThrow();
    expect(await repo.list(MEERA)).toEqual([]);
  });
  it("lists only the asked profile's rows and skips invalid ones", async () => {
    const { repo, put } = await setup();
    await repo.setCount(MEERA, CAND, 3);
    await put("refills", { id: "junk", profileId: MEERA, count: "many" });
    await put("refills", { ...rec(4), id: "x", profileId: ARJUN });
    expect((await repo.list(MEERA)).map((r) => r.candidateId)).toEqual([CAND]);
  });
  it("clearCount removes the row so the quantity is unknown again", async () => {
    const { repo } = await setup();
    await repo.setCount(MEERA, CAND, 3);
    await repo.clearCount(MEERA, CAND);
    expect(await repo.list(MEERA)).toEqual([]);
  });
  it("clearCount refuses an inactive profile and leaves the row", async () => {
    const { repo } = await setup();
    await repo.setCount(MEERA, CAND, 3);
    await expect(repo.clearCount(ARJUN, CAND)).rejects.toThrow();
    expect(await repo.list(MEERA)).toHaveLength(1);
  });
  it("reads only this profile's valid taken reports", async () => {
    const { repo, put } = await setup();
    await put("doseReports", taken(2));
    await put("doseReports", taken(3, "after-breakfast", { status: "skipped" }));
    await put("doseReports", { ...taken(4), id: "other", profileId: ARJUN });
    await put("doseReports", { id: "junk", profileId: MEERA });
    expect((await repo.listStoredTakenReports(MEERA)).map((r) => r.id)).toEqual([taken(2).id]);
  });
  it("a recount after reports already exist does not decrement them again", async () => {
    const { repo, put } = await setup("2026-12-05T06:00:00Z");
    await put("doseReports", taken(2));
    await put("doseReports", taken(3));
    const r = await repo.setCount(MEERA, CAND, 10);
    expect(computeRefillStatus(daily, r, await repo.listStoredTakenReports(MEERA))).toMatchObject({ remaining: 10 });
  });
});

describe("nudge copy", () => {
  it("never mentions ordering, buying, skipping, changing doses or judging words", () => {
    const text = Object.entries(MESSAGES.en)
      .filter(([k]) => k.startsWith("refills."))
      .map(([, v]) => (typeof v === "string" ? v : `${v.one} ${v.other}`))
      .join(" ");
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toMatch(/\b(order|buy|purchase|skip|stretch|reduce|change|high|normal|missed)\b/i);
  });
});
