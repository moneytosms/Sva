import { cpLen, type TranscriptRevision } from "@sva/contracts";
import { describe, expect, it } from "vitest";
import { checkReview, extractDurationHint } from "../lib/consultation/extract";
import { buildQueue, complete, progress, reject } from "../lib/consultation/reviewQueue";
import { editSegment, newSegment } from "../lib/consultation/segments";
import type { MedicationProposal } from "../lib/plan/medication";

const PROFILE_ID = "00000001-0000-4000-8000-000000000001";
const REQ_ID = "00000001-0000-4000-8000-000000000002";

function makeTranscript(texts: string[]): TranscriptRevision {
  return {
    consultationId: "00000003-0000-4000-8000-000000000003",
    profileId: PROFILE_ID,
    revision: 1,
    source: "local",
    locale: "en-IN",
    segments: texts.map((text) => editSegment(newSegment(text), text, "doctor")),
  };
}

const missing = { status: "missing", origin: "extraction", evidence: null, value: null };

function makeMedProposal(t: TranscriptRevision): MedicationProposal {
  const s = t.segments[0];
  const ev = (q: string) => {
    const at = s.text.indexOf(q);
    return { segmentId: s.id, revision: 1, startChar: cpLen(s.text.slice(0, at)), endChar: cpLen(s.text.slice(0, at)) + cpLen(q), quote: q };
  };
  const present = (q: string, value: unknown) => ({ status: "present", origin: "extraction", evidence: ev(q), value });
  return {
    id: crypto.randomUUID(),
    kind: "medication",
    uncertainty: [],
    name: present("Metformin", "Metformin"),
    strength: present("500 mg", { value: 500, unit: "mg", raw: "500 mg" }),
    dose: present("1 tablet", { value: 1, unit: "tablet", raw: "1 tablet" }),
    frequency: present("daily", "daily"),
    weekday: missing,
    mealTiming: present("after breakfast", { relation: "after", meal: "breakfast" }),
    explicitTimes: missing,
    startDate: missing,
  } as MedicationProposal;
}

describe("checkReview and extractDurationHint", () => {
  it("defaults advice, questions, and offTopicSegmentIds to empty when absent", () => {
    const t = makeTranscript(["Take Metformin 500 mg 1 tablet daily after breakfast for 5 days."]);
    const med = makeMedProposal(t);
    const res = checkReview(t, { schemaVersion: "1.0", requestId: REQ_ID, revision: 1, mode: "rules", candidates: [med], warnings: [] });
    expect(res.candidates).toHaveLength(1);
    expect(res.advice).toEqual([]);
    expect(res.questions).toEqual([]);
    expect(res.offTopicSegmentIds).toEqual([]);
    expect(extractDurationHint(med, t)).toBe("for 5 days");
  });

  it("parses and validates advice, questions, and offTopicSegmentIds when present", () => {
    const t = makeTranscript([
      "Take Metformin 500 mg 1 tablet daily after breakfast.",
      "Drink plenty of water and walk for 20 minutes.",
      "Should I take this before or after tea?",
      "The traffic outside was heavy today.",
    ]);
    const res = checkReview(t, {
      schemaVersion: "1.0",
      requestId: REQ_ID,
      revision: 1,
      mode: "llm",
      candidates: [],
      warnings: [],
      advice: [
        { text: "Walk daily", segmentId: t.segments[1].id, quote: "walk for 20 minutes" },
        { text: "Invalid quote", segmentId: t.segments[1].id, quote: "not in transcript" },
      ],
      questions: [
        { text: "Should I take this before or after tea?", segmentId: t.segments[2].id },
        { text: "Orphan question", segmentId: "00000000-0000-4000-8000-000000000099" },
      ],
      offTopicSegmentIds: [t.segments[3].id, "00000000-0000-4000-8000-000000000099"],
    });
    expect(res.advice).toEqual([{ text: "Walk daily", segmentId: t.segments[1].id, quote: "walk for 20 minutes" }]);
    expect(res.questions).toEqual([{ text: "Should I take this before or after tea?", segmentId: t.segments[2].id }]);
    expect(res.offTopicSegmentIds).toEqual([t.segments[3].id]);
  });

  it("still rejects unexpected top-level keys like state", () => {
    const t = makeTranscript(["Take Metformin 500 mg 1 tablet daily after breakfast."]);
    expect(() =>
      checkReview(t, { schemaVersion: "1.0", requestId: REQ_ID, revision: 1, mode: "rules", candidates: [], warnings: [], state: "verified" }),
    ).toThrow();
  });
});

describe("reviewQueue progress", () => {
  it("counts done and rejected items against total", () => {
    let q = buildQueue([
      { id: "a", kind: "medication", label: "Med A", uncertain: false },
      { id: "b", kind: "medication", label: "Med B", uncertain: false },
      { id: "c", kind: "followUp", label: "Follow-up", uncertain: false },
    ]);
    expect(progress(q)).toEqual({ checked: 0, total: 3 });
    q = complete(q, "a");
    expect(progress(q)).toEqual({ checked: 1, total: 3 });
    q = reject(q, "c");
    expect(progress(q)).toEqual({ checked: 2, total: 3 });
  });
});
