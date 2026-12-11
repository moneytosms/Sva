import { describe, expect, it, vi } from "vitest";
import { askAyuWithGuides } from "@/lib/ayu/guides";
import { classify } from "@/lib/ayu/rules";

const sessionId = "00000002-0000-4000-8000-000000000002";
const requestId = "00000003-0000-4000-8000-000000000003";
const question = "What is PM-JAY?";
const answer = {
  guideId: "example-scheme", guideTitle: "Example scheme", sectionHeading: "Summary",
  blockId: "example-scheme.summary.1", text: "This is a cited synthetic reference.", caveat: "Check the official source.",
  lastVerified: "2026-12-11",
  sources: [{ title: "Example source", publisher: "Example publisher", url: "https://example.test/guide", accessed: "2026-12-11", kind: "primary" }],
};

const intent = (text: string) => Response.json({ schemaVersion: "1.0", requestId, result: classify(text) });
const reply = (match = true) => Response.json({
  schemaVersion: "1.0", requestId, status: match ? "answered" : "out_of_corpus",
  answer: match ? answer : null, processingPlace: "sva_server",
});

describe("Ask Ayu's cited guide fallback", () => {
  it.each(["chest pain", "double my dose", "should I take paracetamol?", "Is a BP of 140/90 high under PM-JAY?", "What is the correct dosage of metformin under PM-JAY?", "record my temperature", "what is due today?"])(
    "leaves %s with the existing safety and intent path", async (text) => {
      const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => intent(text));
      const result = await askAyuWithGuides(text, "en-IN", sessionId, new AbortController().signal, { fetch }, true);
      expect(result.kind).toBe(text === "chest pain" ? "urgent" : "result");
      const paths = fetch.mock.calls.map(([path]) => path);
      expect(paths).toEqual(text === "chest pain" ? [] : ["/api/intent"]);
    },
  );

  it("returns a validated verbatim response and sends the session signal", async () => {
    const signal = new AbortController().signal;
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(question)).mockResolvedValueOnce(reply());
    await expect(askAyuWithGuides(question, "hi-IN", sessionId, signal, { fetch }, true)).resolves.toEqual({ kind: "guide", answer });
    expect(fetch).toHaveBeenNthCalledWith(2, "/api/guides/answer", expect.objectContaining({
      signal, method: "POST", body: JSON.stringify({ sessionId, question, locale: "hi-IN" }),
    }));
  });

  it("distinguishes a corpus refusal from an unavailable guide", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(question)).mockResolvedValueOnce(reply(false));
    await expect(askAyuWithGuides(question, "en-IN", sessionId, new AbortController().signal, { fetch }, true))
      .resolves.toEqual({ kind: "out_of_corpus" });
    fetch.mockResolvedValueOnce(intent(question)).mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 503 }));
    await expect(askAyuWithGuides(question, "en-IN", sessionId, new AbortController().signal, { fetch }, true))
      .resolves.toEqual({ kind: "guide_unavailable" });
  });

  it("preserves consultation disambiguation and offline intent behavior", async () => {
    const signal = new AbortController().signal;
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(question));
    await expect(askAyuWithGuides(question, "en-IN", sessionId, signal, { fetch }, false)).resolves.toMatchObject({ kind: "result" });
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockReset().mockRejectedValue(new TypeError("offline"));
    await expect(askAyuWithGuides(question, "en-IN", sessionId, signal, { fetch }, true)).resolves.toMatchObject({ kind: "result", offline: true });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("drops a guide reply received after the turn aborts", async () => {
    const controller = new AbortController();
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(question)).mockImplementationOnce(async () => {
      controller.abort();
      return reply();
    });
    await expect(askAyuWithGuides(question, "en-IN", sessionId, controller.signal, { fetch }, true))
      .resolves.toEqual({ kind: "aborted" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
