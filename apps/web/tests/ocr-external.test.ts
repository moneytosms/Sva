import { grant, revoke, revokeAll, type Grant } from "../lib/consent/grants";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OcrResult } from "../lib/db/documents";
import { extractExternalOcr, ExternalOcrError, fetchOcrStatus } from "../lib/ocr/external";
import { SessionManager } from "../lib/session/session";

const id = "f663f809-69a2-4d3e-97ef-53aefc30654b";
const signal = new AbortController().signal;
const scope = { profileId: "a", feature: "ocr", route: "azure-document-intelligence", noticeVersion: 1 } as const;
const input = { blob: new Blob(["synthetic"], { type: "image/jpeg" }), sessionId: id, profileId: "a", grant: grant(scope) };
beforeEach(() => { input.grant = grant(scope); });
afterEach(revokeAll);
const status = { schemaVersion: "1.0", external: { provider: "azure-document-intelligence", state: "ready" }, maxBytes: 4000000, maxPages: 2 };
const result = { schemaVersion: "1.0", requestId: id, engine: "azure-document-intelligence", processingPlace: "external", pageCount: 2, pagesRead: 1, lines: [{ text: "Synthetic", box: { x: 0, y: 0, w: 1, h: 1 } }], warnings: ["PAGES_TRUNCATED"] };
afterEach(() => vi.unstubAllGlobals());

it("refuses missing, wrong-feature, wrong-profile, wrong-provider, replaced and revoked grants before sending", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  const denied = [
    undefined,
    grant({ ...scope, feature: "playback" }),
    grant({ ...scope, profileId: "b" }),
    grant({ ...scope, route: "other" }),
    input.grant,
  ];
  for (const value of denied) {
    await expect(extractExternalOcr({ ...input, grant: value as Grant }, signal)).rejects.toEqual(new ExternalOcrError(403));
  }
  const revoked = grant(scope);
  revoke("a", "ocr");
  await expect(extractExternalOcr({ ...input, grant: revoked }, signal)).rejects.toEqual(new ExternalOcrError(403));
  expect(fetch).not.toHaveBeenCalled();
});

it("aborts on revoke and rejects a late reply even if permission is granted again", async () => {
  let respond!: (value: Response) => void;
  const fetch = vi.fn((_url: string, _init: RequestInit) => new Promise<Response>((resolve) => { respond = resolve; }));
  vi.stubGlobal("fetch", fetch);
  const pending = extractExternalOcr(input, signal);
  revoke("a", "ocr");
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  grant(scope);
  respond(Response.json(result));
  await expect(pending).rejects.toEqual(new ExternalOcrError(499));
});

it("checks again after parsing a response body", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => {
    revoke("a", "ocr");
    return result;
  } })));
  await expect(extractExternalOcr(input, signal)).rejects.toEqual(new ExternalOcrError(499));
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
  const manager = new SessionManager(input.profileId);
  const session = manager.current();
  let respond!: (value: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { respond = resolve; })));
  const pending = manager.guard(session, extractExternalOcr({ ...input, sessionId: session.id }, session.signal));
  manager.switchTo(crypto.randomUUID());
  respond(Response.json(result));
  await expect(pending).rejects.toBe("profile_switch");
});
