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
