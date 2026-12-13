import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtractRequest, evidenceProblem, proposalEvidence } from "@sva/contracts";
import { extractLocal } from "@/lib/consultation/rules";
import enFixtures from "./fixtures/extract-en.json";
import followUpFixtures from "./fixtures/extract-followups.json";
import mlHiFixtures from "./fixtures/extract-ml-hi.json";

interface Entry {
  key: string;
  request: unknown;
  response: unknown;
}

const entries: Entry[] = [...enFixtures, ...mlHiFixtures, ...followUpFixtures];

const VISIT_NOTES = new Set(["advice", "questions", "offTopicSegmentIds"]);

// Ids are random per run (uuid4 in Python, randomUUID here); everything else must match exactly.
const strip = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(strip);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        // The server leaves the empty visit-note lists off the wire; the contract parser fills them in.
        .filter(([key, inner]) => key !== "id" && key !== "requestId" && !(VISIT_NOTES.has(key) && Array.isArray(inner) && inner.length === 0))
        .map(([key, inner]) => [key, strip(inner)]),
    );
  }
  return value;
};

describe("on-device rules match the server fixtures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(entries.map((entry) => [entry.key, entry] as const))("%s", (_key, entry) => {
    expect(strip(extractLocal(entry.request))).toEqual(strip(entry.response));
  });

  it("every evidence span matches its request transcript", () => {
    for (const entry of entries) {
      const request = ExtractRequest.parse(entry.request);
      const texts = new Map(request.segments.map((s) => [s.id, s.text]));
      for (const candidate of extractLocal(entry.request).candidates) {
        for (const evidence of proposalEvidence(candidate)) {
          expect(evidenceProblem(evidence, request.revision, texts), entry.key).toBeNull();
        }
      }
    }
  });

  it("never fetches or reads storage", () => {
    const fetchSpy = vi.fn();
    const storageRead = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubGlobal("localStorage", { getItem: storageRead, setItem: vi.fn(), removeItem: vi.fn(), key: vi.fn(), length: 0, clear: vi.fn() });
    vi.stubGlobal("indexedDB", { open: storageRead });
    for (const entry of entries) extractLocal(entry.request);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageRead).not.toHaveBeenCalled();
  });

  it("rejects a request the contract refuses", () => {
    expect(() => extractLocal({ sessionId: "not-a-uuid" })).toThrow();
  });
});
