import { describe, expect, it } from "vitest";
import { circleFacts, detectCircleQuestion, matchPeople } from "../lib/ayu/tasks/circle";

// Synthetic people only; no real names or health values appear in these fixtures.
const NOW = new Date("2026-12-10T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60 * 1000).toISOString();
const SUBJECT_ID = "7d1f0c2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f";

const summary = {
  schemaVersion: "1.0",
  subjectId: SUBJECT_ID,
  localDate: "2026-12-10",
  timezone: "Asia/Kolkata",
  generatedAt: hoursAgo(1),
  doses: [
    { occurrenceId: "o-1", medicineLabel: "Sample tablet", slotTime: "08:00", status: "taken" },
    { occurrenceId: "o-2", medicineLabel: "Sample tablet", slotTime: "20:00", status: "not_reported" },
  ],
  nextFollowUp: null,
  readings: null,
  emergencyCard: null,
};

function person(displayName: string, overrides: Record<string, unknown> = {}) {
  return {
    subjectId: SUBJECT_ID,
    displayName,
    scopes: ["view_adherence", "view_summary"],
    summary,
    publishedAt: hoursAgo(1),
    stale: false,
    sosActive: false,
    ...overrides,
  } as never;
}

describe("detectCircleQuestion", () => {
  it("reads the name after 'how is'", () => {
    expect(detectCircleQuestion("How is Amma doing?")).toEqual({ name: "Amma" });
  });

  it("reads the name after \"how's\" with a curly apostrophe", () => {
    expect(detectCircleQuestion("How’s Dad")).toEqual({ name: "Dad" });
  });

  it("returns no name for a pronoun after 'did'", () => {
    expect(detectCircleQuestion("did my mother take her medicines")).toEqual({ name: null });
  });

  it("detects a family update request without a name", () => {
    expect(detectCircleQuestion("family update please")).toEqual({ name: null });
  });

  it("returns null for an unrelated question", () => {
    expect(detectCircleQuestion("what is due today")).toBeNull();
  });
});

describe("circleFacts", () => {
  it("has null counts and publishedAt when there is no summary", () => {
    expect(circleFacts(person("Amma", { summary: null, publishedAt: null }), NOW)).toEqual({
      personId: SUBJECT_ID,
      displayName: "Amma",
      publishedAt: null,
      stale: false,
      counts: null,
    });
  });

  it("marks a 30-hour-old summary stale", () => {
    expect(circleFacts(person("Amma", { publishedAt: hoursAgo(30) }), NOW).stale).toBe(true);
  });

  it("keeps not-reported as a count, not a conclusion", () => {
    expect(circleFacts(person("Amma"), NOW).counts).toEqual({ taken: 1, skipped: 0, notReported: 1, total: 2 });
  });

  it("hides counts without the view_adherence scope", () => {
    expect(circleFacts(person("Amma", { scopes: ["view_summary"] }), NOW).counts).toBeNull();
  });
});

describe("matchPeople", () => {
  const amma = person("Amma");
  const dad = person("Dad");

  it("matches a display name exactly, ignoring case", () => {
    expect(matchPeople([amma, dad] as never[], "amma")).toEqual([amma]);
  });

  it("falls back to everyone when no name matches", () => {
    expect(matchPeople([amma, dad] as never[], "Nobody")).toEqual([amma, dad]);
  });

  it("returns everyone when no name was given", () => {
    expect(matchPeople([amma, dad] as never[], null)).toEqual([amma, dad]);
  });
});
