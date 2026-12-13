import { expect, it, vi } from "vitest";
import { createGuidesClient } from "../src/clients/guides";

const answer = {
  guideId: "sample", guideTitle: "Sample", sectionHeading: "Section", blockId: "one",
  text: "Fixture only.", caveat: null, lastVerified: "2026-01-01",
  sources: [{ title: "Title", publisher: "Publisher", url: "https://example.org", accessed: "2026-01-01", kind: "primary" }],
};
const response = { schemaVersion: "1.0", processingPlace: "sva_server", requestId: crypto.randomUUID(), status: "answered", answer };
const origin = "https://internal.example";

it("uses a fresh anonymous session and only the guide request fields", async () => {
  const sessions = new Set<string>();
  const request = vi.fn<typeof fetch>(async () => Response.json(response));
  const guides = createGuidesClient(origin, request);
  for (let i = 0; i < 2; i++) {
    expect(await guides.answer("Sample?", "ml-IN")).toEqual(answer);
    const [url, init] = request.mock.calls[i]!;
    expect(String(url)).toBe(origin + "/v1/guides/answer");
    expect(init).toMatchObject({ method: "POST", redirect: "error", signal: expect.any(AbortSignal) });
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual({ sessionId: expect.any(String), question: "Sample?", locale: "ml-IN" });
    sessions.add(body.sessionId);
  }
  expect(sessions.size).toBe(2);
});

it.each([
  new Response(null, { status: 503 }), new Response("{"), Response.redirect(origin),
  Response.json({ ...response, answer: { ...answer, sources: [] } }),
  Response.json({ ...response, status: "out_of_corpus", answer: null }),
])("fails closed on unavailable or uncited answers %#", async (res) => {
  expect(await createGuidesClient(origin, async () => res).answer("Sample?", "en-IN")).toBeNull();
});

it("bounds input and times out without exposing transport errors", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
  try {
    const request = vi.fn<typeof fetch>(async (_, init) => {
      init?.signal?.throwIfAborted();
      return Response.json(response);
    });
    const client = createGuidesClient(origin, request);
    expect(await client.answer("x".repeat(241), "hi-IN")).toBeNull();
    expect(request).not.toHaveBeenCalled();
    expect(await client.answer("Sample?", "hi-IN")).toBeNull();
    expect(timeout).toHaveBeenCalledWith(8000);
  } finally {
    timeout.mockRestore();
  }
});
