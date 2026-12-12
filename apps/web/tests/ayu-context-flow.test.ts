import { describe, expect, it } from "vitest";
import { type Answer, dayAnswer, isKal, type Records } from "../lib/ayu/answer";
import { occurrenceId } from "../lib/plan/occurrences";
import type { MedicationPlan } from "../lib/db/plans";

const MEERA = "00000020-0000-4000-8000-000000000020";
const TZ = "Asia/Kolkata";
const TODAY = "2026-11-30";
const YESTERDAY = "2026-11-29";
const TOMORROW = "2026-12-01";
// 12:00 in Kolkata on TODAY.
const NOON = new Date("2026-11-30T06:30:00Z");

function plan(over: Partial<MedicationPlan> & Pick<MedicationPlan, "id" | "nameRaw">): MedicationPlan {
  return {
    profileId: MEERA,
    candidateId: over.id.split(":")[0],
    candidateVersion: 1,
    consultationId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c99",
    transcriptRevision: 1,
    strength: { value: 500, unit: "mg", raw: "500 mg" },
    dose: { value: 1, unit: "tablet", raw: "1 tablet" },
    frequency: "daily",
    weekday: null,
    mealTiming: null,
    explicitTimes: null,
    startDate: null,
    endDate: null,
    status: "active",
    verification: { method: "prescription_checked", verifiedAt: "2026-11-29T04:00:00Z", attestedFields: [] },
    provenance: { transcriptRetained: false, quotes: [] },
    createdAt: "2026-11-29T04:00:00Z",
    ...over,
  };
}

const amlodipine = plan({
  id: "00000021-0000-4000-8000-000000000021:v1",
  candidateId: "00000021-0000-4000-8000-000000000021",
  nameRaw: "Amlodipine",
  strength: { value: 5, unit: "mg", raw: "5 mg" },
  frequency: "twice_daily",
  explicitTimes: ["08:00", "20:00"],
});
const metformin = plan({
  id: "00000022-0000-4000-8000-000000000022:v1",
  candidateId: "00000022-0000-4000-8000-000000000022",
  nameRaw: "metformin",
  mealTiming: { relation: "after", meal: "breakfast" },
});
// Weekly on a weekday that is neither yesterday's nor tomorrow's, so it never applies to either day.
const weekly = plan({
  id: "00000023-0000-4000-8000-000000000023:v1",
  candidateId: "00000023-0000-4000-8000-000000000023",
  nameRaw: "Vitamin D",
  strength: null,
  frequency: "weekly",
  weekday: "fri",
  explicitTimes: ["10:30"],
});
const PLANS = [amlodipine, metformin, weekly];

function records(over: Partial<Records> = {}): Records {
  return { profileId: MEERA, plans: PLANS, reports: [], prefs: {}, snoozes: [], followUps: [], tasks: [], drafts: [], ...over };
}

// Every day answer is a "today"-kind list; anything else is a test failure, not an empty list.
const day = (a: Answer) => {
  if (a.kind !== "today") throw new Error(`expected a day list, got ${a.kind}`);
  return a;
};
const states = (a: Answer) => day(a).lines.map((l) => `${l.medicine} ${l.when}: ${l.state}`);

describe("dayAnswer", () => {
  it("lists every active-plan dose of tomorrow as upcoming, with the date in the caption", () => {
    const a = dayAnswer(records(), "Meera", TOMORROW, NOON, TZ, "en-IN");
    expect(states(a).sort()).toEqual([
      "Amlodipine 5 mg, 1 tablet at 08:00: upcoming",
      "Amlodipine 5 mg, 1 tablet at 20:00: upcoming",
      "metformin 500 mg, 1 tablet after breakfast, reminder 09:30: upcoming",
    ]);
    expect(day(a).caption).toMatch(/^3 doses on .*2026\b/);
    expect(day(a).caption).toMatch(/Dec/);
    expect(day(a).caption).not.toMatch(/missed|due now|not reported/i);
  });

  it("maps a taken report on yesterday to reported taken and an absent one to not reported, never missed", () => {
    const taken = { id: occurrenceId(amlodipine.id, YESTERDAY, "08:00"), profileId: MEERA, status: "taken" as const };
    const a = dayAnswer(records({ reports: [taken] }), "Meera", YESTERDAY, NOON, TZ, "en-IN");
    expect(states(a).sort()).toEqual([
      "Amlodipine 5 mg, 1 tablet at 08:00: reported taken",
      "Amlodipine 5 mg, 1 tablet at 20:00: not reported",
      "metformin 500 mg, 1 tablet after breakfast, reminder 09:30: not reported",
    ]);
    expect(day(a).caption).toMatch(/^3 doses on /);
    expect(day(a).caption).not.toMatch(/missed/i);
  });

  it("keeps a skipped report on a past day as reported skipped", () => {
    const skipped = { id: occurrenceId(metformin.id, YESTERDAY, "after-breakfast"), profileId: MEERA, status: "skipped" as const };
    const a = dayAnswer(records({ reports: [skipped] }), "Meera", YESTERDAY, NOON, TZ, "en-IN");
    expect(states(a)).toContain("metformin 500 mg, 1 tablet after breakfast, reminder 09:30: reported skipped");
  });

  it("uses the clock and snoozes only for today, so today's answer is unchanged", () => {
    const a = dayAnswer(records(), "Meera", TODAY, NOON, TZ, "en-IN");
    expect(day(a).caption.startsWith("3 doses today for Meera.")).toBe(true);
    expect(states(a)).toContain("Amlodipine 5 mg, 1 tablet at 20:00: upcoming");
    expect(states(a)).toContain("Amlodipine 5 mg, 1 tablet at 08:00: not reported");
  });

  it("says plainly when a day has no doses, and never reads another profile's plans", () => {
    const none = dayAnswer(records({ plans: [weekly] }), "Meera", YESTERDAY, NOON, TZ, "en-IN");
    expect(day(none).caption).toMatch(/^No doses are scheduled for .* for Meera in the verified care plan\.$/);
    const other = dayAnswer(records({ plans: [{ ...amlodipine, profileId: "someone-else" }] }), "Meera", TOMORROW, NOON, TZ, "en-IN");
    expect(states(other)).toEqual([]);
  });

  it("does not change the records it reads", () => {
    const r = records({ reports: [{ id: occurrenceId(amlodipine.id, YESTERDAY, "08:00"), profileId: MEERA, status: "taken" }] });
    const before = JSON.stringify(r);
    dayAnswer(r, "Meera", TOMORROW, NOON, TZ, "en-IN");
    dayAnswer(r, "Meera", YESTERDAY, NOON, TZ, "en-IN");
    expect(JSON.stringify(r)).toBe(before);
  });
});

describe("isKal", () => {
  it.each(["kal", "कल", "Kal?", "what about kal", "and kal"])("%s is the bare Hindi day word", (text) => {
    expect(isKal(text)).toBe(true);
  });

  it.each(["tomorrow", "kal ka kaam", "what is due today?", "कल सुबह की दवा"])("%s is not", (text) => {
    expect(isKal(text)).toBe(false);
  });
});
