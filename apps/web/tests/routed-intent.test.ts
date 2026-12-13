import { afterEach, expect, it, vi } from "vitest";
import { ProcessingFeature } from "@sva/contracts";
import { fetchCatalogue, intentRouteKey, routedIntent } from "@/lib/ayu/routedIntent";
import { grant, PROCESSING_FEATURES, revokeAll } from "@/lib/consent/grants";
import { setCurrentMode } from "@/lib/processing/mode";

const route = { routeId: crypto.randomUUID(), version: 2 };
const scope = { profileId: "example", feature: "intent", route: intentRouteKey(route), noticeVersion: 3 } as const;
const request = { sessionId: crypto.randomUUID(), utterance: "example", locale: "en-IN" as const, pending: null, allowed: [] };
const response = { requestId: crypto.randomUUID(), schemaVersion: "1.0", result: { intent: "QUERY_TODAY", slots: {}, clarification: null } };
const meta = {
  routeId: route.routeId, routeVersion: route.version, processingPlace: "external",
  processors: [{ name: "Example", role: "model_provider", region: null }],
};
const signal = new AbortController().signal;
const reply = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));

afterEach(() => {
  revokeAll();
  setCurrentMode("connected");
});

it("matches contracted processing features apart from web-only live places", () => {
  expect(PROCESSING_FEATURES).toEqual([...ProcessingFeature.options, "places_live"]);
});

it("requires a current intent grant for this route version before fetching", async () => {
  const send = reply(null);
  const old = grant(scope);
  const current = grant(scope);
  for (const g of [null, old, { ...current }, grant({ ...scope, feature: "ocr" })]) {
    expect(await routedIntent(request, g, route, signal, send)).toEqual({ kind: "no_grant" });
  }
  expect(await routedIntent(request, current, { ...route, version: 3 }, signal, send)).toEqual({ kind: "no_grant" });
  expect(send).not.toHaveBeenCalled();
});

it("sends only the strict request and binding, and verifies the response route", async () => {
  const g = grant(scope);
  const send = reply({ response, meta });
  expect(await routedIntent(request, g, route, signal, send)).toEqual({ kind: "ok", response, meta });
  const [url, init] = send.mock.calls[0];
  expect(url).toBe("/api/intent/routed");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual({
    request, binding: { grantId: g.id, feature: "intent", noticeVersion: 3, routeId: route.routeId, routeVersion: 2 },
  });
  expect(await routedIntent(request, g, route, signal, reply({ response, meta: { ...meta, routeVersion: 1 } })))
    .toEqual({ kind: "failed", code: "STALE_ROUTE" });
});

it("accepts server-only safety results without inventing an external provider", async () => {
  const local = { processingPlace: "sva_server", processors: [] };
  const urgent = { ...response, result: { ...response.result, intent: "URGENT_HELP" } };
  const g = grant(scope);
  expect(await routedIntent(request, g, route, signal, reply({ response: urgent, meta: local })))
    .toEqual({ kind: "ok", response: urgent, meta: local });
  expect((await routedIntent(request, g, route, signal, reply({ response, meta: local }))).kind).toBe("failed");
});

it("aborts on revocation or caller cancellation and ignores a late successful reply", async () => {
  const caller = new AbortController();
  for (const cancel of [revokeAll, () => grant(scope), () => caller.abort()]) {
    const send = reply({ response, meta });
    const pending = routedIntent(request, grant(scope), route, caller.signal, send);
    cancel();
    expect(send.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(await pending).toEqual({ kind: "revoked" });
  }
});

it("rejects malformed replies and does not relay arbitrary errors or retry", async () => {
  const g = grant(scope);
  const error = { requestId: crypto.randomUUID(), error: { code: "STALE_ROUTE", message: "example", retryable: false } };
  expect(await routedIntent(request, g, route, signal, reply(error, 409))).toEqual({ kind: "failed", code: "STALE_ROUTE" });
  for (const send of [reply({ response, meta, extra: true }), reply({ error: { code: "example" } }, 500)]) {
    expect(await routedIntent(request, g, route, signal, send)).toMatchObject({ kind: "failed", code: expect.not.stringContaining("example") });
    expect(send).toHaveBeenCalledTimes(1);
  }
});

it("validates the catalogue and blocks both paths in device-only mode", async () => {
  const catalogue = { schemaVersion: "1.0", catalogueVersion: 1, routes: [] };
  const send = reply(catalogue);
  expect(await fetchCatalogue(signal, send)).toEqual(catalogue);
  expect(send.mock.calls[0][0]).toBe("/api/capabilities/catalogue");
  expect(await fetchCatalogue(signal, reply({ ...catalogue, extra: true }))).toBeNull();
  setCurrentMode("device_only");
  expect(await fetchCatalogue(signal, send)).toBeNull();
  expect((await routedIntent(request, grant(scope), route, signal, send)).kind).toBe("failed");
  expect(send).toHaveBeenCalledTimes(1);
});
