import { describe, expect, it } from "vitest";
import { accessRows, cleanlinessView, liveAccessRows } from "@/lib/civic/access";
import type { Cleanliness } from "@/lib/civic/placeSchema";

const sourceUrl = "https://example.test/synthetic-observation";
const checked = "2026-12-01";
const unknown = { value: "unknown", source: null, checked: null, sourceUrl: null } as const;
const noClaim = { value: "unknown", checked: null, sourceUrl: null } as const;
const allUnknown = ["entrance", "parking", "seating", "toilet"].map((feature) => ({ feature, ...unknown }));

describe("accessibility evidence", () => {
  it("leaves each feature unknown when there is no evidence", () => {
    expect(accessRows(undefined)).toEqual(allUnknown);
    expect(liveAccessRows(null)).toEqual(allUnknown);
  });

  it("keeps separately checked sources, dates, and answers", () => {
    expect(accessRows({
      entrance: { value: "yes", checked, sourceUrl },
      parking: noClaim,
      seating: noClaim,
      toilet: { value: "no", checked: "2026-11-30", sourceUrl },
    })).toEqual([
      { feature: "entrance", value: "yes", source: "sva_checked", checked, sourceUrl },
      { feature: "parking", ...unknown },
      { feature: "seating", ...unknown },
      { feature: "toilet", value: "no", source: "sva_checked", checked: "2026-11-30", sourceUrl },
    ]);
  });

  it("does not turn missing live attributes into negatives, dates or references", () => {
    expect(liveAccessRows({ entrance: "yes", parking: "unknown", seating: "no", toilet: "yes" })).toEqual([
      { feature: "entrance", value: "yes", source: "google_places", checked: null, sourceUrl: null },
      { feature: "parking", ...unknown },
      { feature: "seating", value: "no", source: "google_places", checked: null, sourceUrl: null },
      { feature: "toilet", value: "yes", source: "google_places", checked: null, sourceUrl: null },
    ]);
  });
});

describe("dated cleanliness observations", () => {
  const atKolkataMidnight = new Date("2026-12-10T18:30:00Z"); // Dec 11 in Kerala
  const observation = (observed: string): Cleanliness => ({ observed, sourceTitle: "Synthetic observation", sourceUrl });

  it("counts Kerala calendar days and includes exactly 30 days", () => {
    expect(cleanlinessView(observation("2026-12-01"), atKolkataMidnight)).toEqual({
      kind: "observed", ...observation("2026-12-01"), ageDays: 10,
    });
    expect(cleanlinessView(observation("2026-11-11"), atKolkataMidnight)).toMatchObject({ kind: "observed", ageDays: 30 });
    expect(cleanlinessView(observation("2026-12-11"), atKolkataMidnight)).toMatchObject({ kind: "observed", ageDays: 0 });
  });

  it("never treats missing, stale, future or invalid evidence as an observation", () => {
    for (const entry of [undefined, observation("2026-11-10"), observation("2026-12-12"), observation("2026-11-31")]) {
      expect(cleanlinessView(entry, atKolkataMidnight)).toEqual({ kind: "unknown" });
    }
    expect(cleanlinessView(observation("2026-12-01"), atKolkataMidnight, 9)).toEqual({ kind: "unknown" });
    expect(cleanlinessView(observation("2026-12-01"), new Date(NaN))).toEqual({ kind: "unknown" });
  });
});
