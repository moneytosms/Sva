import { afterEach, expect, it, vi } from "vitest";
import { OcrResult } from "../lib/db/documents";
import { extractExternalOcr, ExternalOcrError, fetchOcrStatus } from "../lib/ocr/external";
import { SessionManager } from "../lib/session/session";

const id = "f663f809-69a2-4d3e-97ef-53aefc30654b";
const signal = new AbortController().signal;
const input = { blob: new Blob(["synthetic"], { type: "image/jpeg" }), sessionId: id, externalProcessingConsent: true as const };
const status = { schemaVersion: "1.0", external: { provider: "azure-document-intelligence", state: "ready" }, maxBytes: 4000000, maxPages: 2 };
const result = { schemaVersion: "1.0", requestId: id, engine: "azure-document-intelligence", processingPlace: "external", pageCount: 2, pagesRead: 1, lines: [{ text: "Synthetic", box: { x: 0, y: 0, w: 1, h: 1 } }], warnings: ["PAGES_TRUNCATED"] };
afterEach(() => vi.unstubAllGlobals());

it("refuses missing or false consent before making a request", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  for (const value of [false, undefined]) {
    await expect(extractExternalOcr({ ...input, externalProcessingConsent: value } as unknown as typeof input, signal)).rejects.toThrow();
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("validates status and falls back to disabled", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(status)).mockResolvedValueOnce(Response.json({ ...status, extra: true })).mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  expect(await fetchOcrStatus(signal)).toEqual(status);
  expect((await fetchOcrStatus(signal)).external.state).toBe("disabled");
  expect((await fetchOcrStatus(signal)).external.state).toBe("disabled");
});

it("validates the response and adds UUIDs and external provenance", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(result)).mockResolvedValueOnce(Response.json({ ...result, extra: true }));
  vi.stubGlobal("fetch", fetch);
  const out = await extractExternalOcr(input, signal);
  expect(OcrResult.parse(out.result).processingPlace).toBe("external");
  expect(out.warnings).toEqual(["PAGES_TRUNCATED"]);
  expect(fetch.mock.calls[0][0]).toBe("/api/ocr/extract");
  const body = fetch.mock.calls[0][1].body as FormData;
  expect(JSON.parse(String(body.get("metadata")))).toEqual({ sessionId: id, externalProcessingConsent: true });
  expect(body.get("image")).toBeInstanceOf(Blob);
  await expect(extractExternalOcr(input, signal)).rejects.toThrow();
});

it.each([413, 429, 503, 500])("exposes HTTP %i without server text", async (code) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private detail", { status: code })));
  await expect(extractExternalOcr(input, signal)).rejects.toEqual(new ExternalOcrError(code));
});

it("does not upload after cancellation", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  const controller = new AbortController(); controller.abort();
  await expect(extractExternalOcr(input, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).not.toHaveBeenCalled();
});

it("drops any upload that settles after the profile changes", async () => {
  const manager = new SessionManager(crypto.randomUUID());
  const session = manager.current();
  let respond!: (value: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { respond = resolve; })));
  const pending = manager.guard(session, extractExternalOcr(input, session.signal));
  manager.switchTo(crypto.randomUUID());
  respond(Response.json(result));
  await expect(pending).rejects.toBe("profile_switch");
});
