import { afterEach, expect, it, vi } from "vitest";
import { searchLive, roundNear } from "@/lib/civic/live";
import { grant, revoke, revokeAll } from "@/lib/consent/grants";
import { setCurrentMode } from "@/lib/processing/mode";
import { SessionManager } from "@/lib/session/session";

const req = { category: "district_hospital", locality: null, near: { lat: 9.543219, lng: 76.73289 } } as const;
const success = () => Response.json({ provider: "google_places", fetchedAt: "2026-01-01T00:00:00Z", results: [] });
const allow = (profileId = "a", route = "google_places") => grant({ profileId, route, feature: "places_live", noticeVersion: 1 });
const search = () => searchLive(req, new AbortController().signal, "a");
afterEach(() => { revokeAll(); vi.unstubAllGlobals(); setCurrentMode("connected"); });

it("never sends without a matching current grant or when offline by choice", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  allow("b");
  expect(await search()).toEqual({ ok: false, reason: "consent" });
  allow("a", "other");
  expect(await search()).toEqual({ ok: false, reason: "consent" });
  allow();
  revoke("a", "places_live");
  expect(await search()).toEqual({ ok: false, reason: "consent" });
  allow();
  setCurrentMode("device_only");
  expect(await search()).toEqual({ ok: false, reason: "offline" });
  expect(fetch).not.toHaveBeenCalled();
});

it("only sends the validated, rounded contract, never the profile or a second location", async () => {
  allow();
  const fetch = vi.fn().mockResolvedValueOnce(success()).mockResolvedValueOnce(success());
  vi.stubGlobal("fetch", fetch);
  expect(roundNear(9.543219, 76.73289)).toEqual({ lat: 9.54, lng: 76.73 });
  expect((await search()).ok).toBe(true);
  expect(fetch.mock.calls[0][0]).toBe("/api/v1/places/search");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ ...req, near: { lat: 9.54, lng: 76.73 } });
  await searchLive({ ...req, near: null, locality: " Test town " }, new AbortController().signal, "a");
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ ...req, near: null, locality: "Test town" });
  await searchLive({ ...req, locality: "Test" }, new AbortController().signal, "a");
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each(["revoke", "switch"])("drops a pending response after %s", async (reason) => {
  const manager = new SessionManager("a");
  const session = manager.current();
  allow();
  let finish!: (r: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; })));
  const pending = searchLive(req, session.signal, session.profileId);
  if (reason === "switch") manager.switchTo("b");
  else { revoke("a", "places_live"); allow(); }
  finish(success());
  expect(await pending).toEqual({ ok: false, reason: "consent" });
});

it.each([[503, "unavailable"], [429, "rate_limited"], [200, "invalid"], [0, "offline"]] as const)(
  "classifies failures (%s)", async (status, reason) => {
    allow();
    vi.stubGlobal("fetch", vi.fn(async () => {
      if (!status) throw new TypeError();
      return Response.json({}, { status });
    }));
    expect(await search()).toEqual({ ok: false, reason });
  },
);

const twoDecimals = /^-?\d+(\.\d{1,2})?$/;

it("sends location as at most 2 decimals with only the contract's fields", async () => {
  allow();
  const fetch = vi.fn(async () => success());
  vi.stubGlobal("fetch", fetch);
  const points = [[9.543219, 76.73289], [10.0049999, 76.2650001], [8.123456789, 77.499999], [12.999, 74.5]] as const;
  for (const [lat, lng] of points) {
    expect((await searchLive({ ...req, near: { lat, lng } }, new AbortController().signal, "a")).ok).toBe(true);
  }
  expect(fetch).toHaveBeenCalledTimes(points.length);
  for (const [, init] of fetch.mock.calls as unknown as [string, RequestInit][]) {
    const raw = String(init.body);
    expect(raw).not.toContain("\"a\"");
    const body: unknown = JSON.parse(raw);
    expect(Object.keys(body as object).sort()).toEqual(["category", "locality", "near"]);
    const { near, locality } = body as { near: Record<string, number>; locality: unknown };
    expect(locality).toBeNull();
    expect(Object.keys(near).sort()).toEqual(["lat", "lng"]);
    for (const value of Object.values(near)) expect(String(value)).toMatch(twoDecimals);
  }
});

it.each([
  ["non-JSON text", () => new Response("<html>oops</html>", { status: 200 })],
  ["truncated JSON", () => new Response("{\"provider\":\"google_pl", { status: 200, headers: { "Content-Type": "application/json" } })],
  ["wrong provider", () => Response.json({ provider: "other", fetchedAt: "2026-01-01T00:00:00Z", results: [] })],
] as const)("treats a malformed body (%s) as invalid", async (_label, reply) => {
  allow();
  vi.stubGlobal("fetch", vi.fn(async () => reply()));
  expect(await search()).toEqual({ ok: false, reason: "invalid" });
});

it("gives 503, 429, network error and malformed body four distinct reasons", async () => {
  allow();
  const replies: (() => Promise<Response>)[] = [
    async () => Response.json({}, { status: 503 }),
    async () => Response.json({}, { status: 429 }),
    async () => { throw new TypeError("network"); },
    async () => new Response("not json", { status: 200 }),
  ];
  const reasons = [];
  for (const reply of replies) {
    vi.stubGlobal("fetch", vi.fn(reply));
    const result = await search();
    expect(result.ok).toBe(false);
    if (!result.ok) reasons.push(result.reason);
  }
  expect(reasons).toEqual(["unavailable", "rate_limited", "offline", "invalid"]);
  expect(new Set(reasons).size).toBe(4);
});

it("after revoke, the next search sends nothing", async () => {
  allow();
  const fetch = vi.fn(async () => success());
  vi.stubGlobal("fetch", fetch);
  expect((await search()).ok).toBe(true);
  revoke("a", "places_live");
  expect(await search()).toEqual({ ok: false, reason: "consent" });
  expect(fetch).toHaveBeenCalledTimes(1);
});

// Mirrors real fetch: rejects with AbortError when its signal aborts.
function abortableFetch() {
  const seen: AbortSignal[] = [];
  const fetch = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
    const signal = init.signal as AbortSignal;
    seen.push(signal);
    signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  }));
  return { fetch, seen };
}

it.each(["revoke", "switch"])("cancels the in-flight request on %s and reports no result", async (reason) => {
  const manager = new SessionManager("a");
  const session = manager.current();
  allow();
  const { fetch, seen } = abortableFetch();
  vi.stubGlobal("fetch", fetch);
  const pending = searchLive(req, session.signal, session.profileId);
  expect(seen).toHaveLength(1);
  expect(seen[0].aborted).toBe(false);
  if (reason === "switch") manager.switchTo("b");
  else revoke("a", "places_live");
  expect(seen[0].aborted).toBe(true);
  expect(await pending).toEqual({ ok: false, reason: "consent" });
});

it("drops a reply whose body arrives after revoke", async () => {
  allow();
  let release!: (value: unknown) => void;
  const body = new Promise((resolve) => { release = resolve; });
  let reading!: () => void;
  const ready = new Promise<void>((resolve) => { reading = resolve; });
  // Revoke only once the body is being read, so the check after parsing is the one under test.
  const response = { ok: true, status: 200, json: () => { reading(); return body; } } as unknown as Response;
  vi.stubGlobal("fetch", vi.fn(async () => response));
  const pending = search();
  await ready;
  revoke("a", "places_live");
  release({ provider: "google_places", fetchedAt: "2026-01-01T00:00:00Z", results: [] });
  expect(await pending).toEqual({ ok: false, reason: "consent" });
});
