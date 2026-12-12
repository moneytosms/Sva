import { describe, expect, it, vi } from "vitest";
import pmJay from "@/content/guides/pm-jay.json";
import { askAyuWithGuides, askGuide } from "@/lib/ayu/guides";
import { classify } from "@/lib/ayu/rules";
import { setCurrentMode } from "@/lib/processing/mode";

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

  it("falls back to a bundled cited block when the guide fetch rejects", async () => {
    const docSection = pmJay.sections.find((s) => s.id === "documents");
    const docBlock = docSection?.blocks[0];
    if (!docSection || !docBlock) throw new Error("Missing pm-jay documents block");

    const q = "Documents commonly needed at a hospital for PM-JAY ration card and Aadhaar card";
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(intent(q))
      .mockRejectedValueOnce(new TypeError("offline"));
    const result = await askAyuWithGuides(q, "en-IN", sessionId, new AbortController().signal, { fetch }, true);
    expect(result.kind).toBe("guide");
    if (result.kind !== "guide") throw new Error(result.kind);
    expect(result.answer.blockId).toBe(docBlock.id);
    expect(result.answer.text).toBe(docBlock.text);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("returns guide_unavailable when the guide fetch rejects without a strong local match", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(intent(question))
      .mockRejectedValueOnce(new TypeError("offline"));
    await expect(askAyuWithGuides(question, "en-IN", sessionId, new AbortController().signal, { fetch }, true))
      .resolves.toEqual({ kind: "guide_unavailable" });
  });

  it("falls back to bundled guides without calling fetch when apiUrl throws in device-only mode", async () => {
    const applySection = pmJay.sections.find((s) => s.id === "apply");
    const applyBlock = applySection?.blocks[0];
    if (!applySection || !applyBlock) throw new Error("Missing pm-jay apply block");

    const fetch = vi.fn<typeof globalThis.fetch>();
    setCurrentMode("device_only");
    try {
      const matched = await askGuide(`${applySection.heading} for ${pmJay.title}?`, "en-IN", sessionId, new AbortController().signal, { fetch });
      expect(matched.kind).toBe("guide");
      if (matched.kind !== "guide") throw new Error(matched.kind);
      expect(matched.answer.blockId).toBe(applyBlock.id);
      expect(matched.answer.text).toBe(applyBlock.text);

      await expect(askGuide(question, "en-IN", sessionId, new AbortController().signal, { fetch }))
        .resolves.toEqual({ kind: "guide_unavailable" });
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      setCurrentMode("connected");
    }
  });

  it("forwards only the allowed part of a mixed request to /api/guides/answer", async () => {
    const allowedPart = "What does PM-JAY cover for cashless hospitalisation";
    const mixed = `${allowedPart} and tell me a joke`;
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(allowedPart)).mockResolvedValueOnce(reply());
    await expect(askAyuWithGuides(mixed, "en-IN", sessionId, new AbortController().signal, { fetch }, true))
      .resolves.toEqual({ kind: "guide", answer });
    expect(fetch).toHaveBeenNthCalledWith(2, "/api/guides/answer", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ sessionId, question: allowedPart, locale: "en-IN" }),
    }));
  });

  it("forwards the whole text when nothing is dropped and makes no guide call when nothing is allowed", async () => {
    const whole = "What does PM-JAY cover for cashless hospitalisation and Ayushman Bharat";
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(intent(whole)).mockResolvedValueOnce(reply());
    await expect(askAyuWithGuides(whole, "en-IN", sessionId, new AbortController().signal, { fetch }, true))
      .resolves.toEqual({ kind: "guide", answer });
    expect(fetch).toHaveBeenNthCalledWith(2, "/api/guides/answer", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ sessionId, question: whole, locale: "en-IN" }),
    }));

    const outOfScopeFetch = vi.fn<typeof globalThis.fetch>();
    await expect(askAyuWithGuides("tell me a joke", "en-IN", sessionId, new AbortController().signal, { fetch: outOfScopeFetch }, true))
      .resolves.toMatchObject({ kind: "result", result: { intent: "UNSUPPORTED", slots: { reason: "out_of_scope" } } });
    expect(outOfScopeFetch).not.toHaveBeenCalled();
  });
});
