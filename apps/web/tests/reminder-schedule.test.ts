import { describe, expect, it } from "vitest";
import type { MedicationPlan } from "../lib/db/plans";
import { type DoseReport, type DoseSnooze, occurrenceId } from "../lib/plan/occurrences";
import { instantFor, notificationIdFor, reminderWindow } from "../lib/plan/reminderSchedule";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const KOLKATA = "Asia/Kolkata";
const NY = "America/New_York";

const base: MedicationPlan = {
  id: "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10:v1",
  profileId: P1,
  candidateId: "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10",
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
  createdAt: "2026-01-01T04:00:00Z",
};
const twice: MedicationPlan = { ...base, id: "aaaa:v1", frequency: "twice_daily", mealTiming: null, explicitTimes: ["08:00", "20:00"] };

// 30 Nov 2026 07:00 in Kolkata = 01:30 UTC (a Monday).
const NOW = new Date("2026-11-30T01:30:00Z");
const input = (over: Partial<Parameters<typeof reminderWindow>[0]> = {}) => ({
  plans: [base],
  profileId: P1,
  reports: [] as DoseReport[],
  reminderPrefs: {},
  snoozes: [] as DoseSnooze[],
  now: NOW,
  timeZone: KOLKATA,
  maxEntries: 400,
  ...over,
});

describe("instantFor", () => {
  it("converts a local date and time to the UTC instant", () => {
    expect(instantFor("2026-11-30", "09:30", KOLKATA).toISOString()).toBe("2026-11-30T04:00:00.000Z");
    expect(instantFor("2026-11-30", "00:15", KOLKATA).toISOString()).toBe("2026-11-29T18:45:00.000Z");
  });
  it("is correct across DST changes in New York", () => {
    expect(instantFor("2026-03-07", "12:00", NY).toISOString()).toBe("2026-03-07T17:00:00.000Z"); // EST
    expect(instantFor("2026-03-08", "12:00", NY).toISOString()).toBe("2026-03-08T16:00:00.000Z"); // EDT from 02:00
    expect(instantFor("2026-03-08", "03:30", NY).toISOString()).toBe("2026-03-08T07:30:00.000Z");
    expect(instantFor("2026-11-01", "12:00", NY).toISOString()).toBe("2026-11-01T17:00:00.000Z"); // EST again
    expect(instantFor("2026-11-01", "00:30", NY).toISOString()).toBe("2026-11-01T04:30:00.000Z");
  });
  it("moves a time inside the spring-forward gap to after the gap, never earlier", () => {
    expect(instantFor("2026-03-08", "02:30", NY).toISOString()).toBe("2026-03-08T07:30:00.000Z"); // 03:30 EDT
  });
  it("picks the first occurrence of a repeated fall-back time", () => {
    expect(instantFor("2026-11-01", "01:30", NY).toISOString()).toBe("2026-11-01T05:30:00.000Z"); // 01:30 EDT
  });
});

describe("notificationIdFor", () => {
  it("is a stable positive 31-bit integer", () => {
    const id = notificationIdFor("x:2026-11-30:08:00", new Set());
    expect(id).toBe(notificationIdFor("x:2026-11-30:08:00", new Set()));
    expect(Number.isInteger(id) && id > 0 && id <= 0x7fffffff).toBe(true);
  });
  it("probes upward past ids already taken", () => {
    const a = notificationIdFor("same", new Set());
    expect(notificationIdFor("same", new Set([a]))).toBe(a + 1);
    expect(notificationIdFor("same", new Set([a, a + 1]))).toBe(a + 2);
  });
});

describe("reminderWindow", () => {
  it("covers 7 local days, meal-relative at the default reminder time", () => {
    const w = reminderWindow(input());
    expect(w).toHaveLength(7);
    expect(w[0].at).toBe("2026-11-30T04:00:00.000Z");
    expect(w[6].at).toBe("2026-12-06T04:00:00.000Z");
    expect(w[0].occurrenceId).toBe(occurrenceId(base.id, "2026-11-30", "after-breakfast"));
    expect(w.every((e) => e.profileId === P1)).toBe(true);
  });
  it("uses the chosen reminder time for meal-relative doses and the prescribed time for explicit ones", () => {
    const w = reminderWindow(input({ plans: [base, twice], reminderPrefs: { [`${base.id}:after-breakfast`]: "08:15" }, days: 1 }));
    // 08:00, 08:15 and 20:00 in Kolkata
    expect(w.map((e) => e.at)).toEqual(["2026-11-30T02:30:00.000Z", "2026-11-30T02:45:00.000Z", "2026-11-30T14:30:00.000Z"]);
  });
  it("schedules weekly plans only on their weekday", () => {
    const w = reminderWindow(input({ plans: [{ ...base, frequency: "weekly", weekday: "wed" }] }));
    expect(w).toHaveLength(1);
    expect(w[0].occurrenceId).toContain("2026-12-02");
  });
  it("leaves out occurrences already reported", () => {
    const id = occurrenceId(base.id, "2026-12-01", "after-breakfast");
    const reports: DoseReport[] = [
      { id, profileId: P1, status: "taken" },
      { id: occurrenceId(base.id, "2026-12-02", "after-breakfast"), profileId: P1, status: "skipped" },
    ];
    const w = reminderWindow(input({ reports }));
    expect(w).toHaveLength(5);
    expect(w.some((e) => e.occurrenceId === id)).toBe(false);
  });
  it("leaves out instants that are not in the future", () => {
    const w = reminderWindow(input({ now: new Date("2026-11-30T04:00:00Z") }));
    expect(w[0].at).toBe("2026-12-01T04:00:00.000Z");
    expect(w).toHaveLength(6);
  });
  it("schedules a snoozed occurrence at its snooze end instead", () => {
    const id = occurrenceId(base.id, "2026-11-30", "after-breakfast");
    const w = reminderWindow(input({ snoozes: [{ id, until: "2026-11-30T05:15:00.000Z" }] }));
    expect(w[0]).toMatchObject({ occurrenceId: id, at: "2026-11-30T05:15:00.000Z" });
    expect(w).toHaveLength(7);
  });
  it("only includes the given profile's plans and reports", () => {
    const other: MedicationPlan = { ...base, id: "other:v1", profileId: P2 };
    expect(reminderWindow(input({ plans: [other] }))).toEqual([]);
    expect(reminderWindow(input({ plans: [base, other], days: 2 })).every((e) => e.profileId === P1)).toBe(true);
    // A report that belongs to another profile never hides this profile's dose.
    const id = occurrenceId(base.id, "2026-11-30", "after-breakfast");
    expect(reminderWindow(input({ reports: [{ id, profileId: P2, status: "taken" }] }))).toHaveLength(7);
  });
  it("keeps the soonest maxEntries", () => {
    const all = reminderWindow(input({ plans: [base, twice] }));
    const few = reminderWindow(input({ plans: [base, twice], maxEntries: 5 }));
    expect(few).toHaveLength(5);
    expect(few.map((e) => e.at)).toEqual(all.slice(0, 5).map((e) => e.at));
  });
  it("is deterministic with unique ids", () => {
    const a = reminderWindow(input({ plans: [base, twice] }));
    expect(reminderWindow(input({ plans: [twice, base] }))).toEqual(a);
    expect(new Set(a.map((e) => e.notificationId)).size).toBe(a.length);
  });
  it("gives colliding occurrence ids distinct ids, deterministically", () => {
    const fnv = (s: string) => {
      let h = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
      return (h & 0x7fffffff) >>> 0;
    };
    const seen = new Map<number, string>();
    let pair: [string, string] | null = null;
    for (let i = 0; !pair; i++) {
      const pid = `p${i}`;
      const h = fnv(occurrenceId(pid, "2026-11-30", "after-breakfast"));
      const prev = seen.get(h);
      if (prev) pair = [prev, pid];
      else seen.set(h, pid);
    }
    const plans = pair.map((id) => ({ ...base, id }));
    const a = reminderWindow(input({ plans, days: 1 }));
    expect(a).toHaveLength(2);
    expect(a[0].notificationId).not.toBe(a[1].notificationId);
    expect(reminderWindow(input({ plans: [...plans].reverse(), days: 1 }))).toEqual(a);
  });
  it("keeps the same local reminder time across a DST change", () => {
    const w = reminderWindow(input({ plans: [twice], timeZone: NY, now: new Date("2026-03-05T12:00:00Z") }));
    const eight = w.filter((e) => e.occurrenceId.endsWith(":08:00")).map((e) => e.at);
    expect(eight).toEqual([
      "2026-03-05T13:00:00.000Z",
      "2026-03-06T13:00:00.000Z",
      "2026-03-07T13:00:00.000Z",
      "2026-03-08T12:00:00.000Z", // EDT from 8 Mar
      "2026-03-09T12:00:00.000Z",
      "2026-03-10T12:00:00.000Z",
      "2026-03-11T12:00:00.000Z",
    ]);
  });
});
