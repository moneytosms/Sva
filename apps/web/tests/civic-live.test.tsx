import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GoogleResults, LiveNotice, LiveResults } from "@/components/civic/LiveResults";
import { PlacesContent } from "@/components/civic/Places";
import { searchLive } from "@/lib/civic/live";
import { grant, revokeAll } from "@/lib/consent/grants";
import { createT } from "@/lib/i18n/t";
import { SessionManager } from "@/lib/session/session";

const manager = new SessionManager("synthetic");
vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({ active: null, session: manager }), useSession: () => manager.current(),
}));
vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));
vi.mock("@/components/shell/AppShell", () => ({ PageHeader: () => null }));

it("starts without consent, results, or requests and excludes blood centres", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  try {
    expect(renderToStaticMarkup(<LiveResults category="blood_centre" />)).toBe("");
    const out = renderToStaticMarkup(<LiveResults category="public_toilet" />);
    expect(out).toContain("Use my location once");
    expect(out).not.toContain("Turn off live search");
    expect(out).not.toContain("Results from Google Maps");
    expect(fetch).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it.each([
  ["offline", "No connection"], ["unavailable", "Live search unavailable"],
  ["invalid", "Couldn’t read"], ["rate_limited", "Search limit reached"],
] as const)("keeps bundled results alongside %s", (reason, phrase) => {
  const out = renderToStaticMarkup(<><PlacesContent initialSearch="?category=district_hospital" /><LiveNotice reason={reason} /></>);
  expect(out).toContain(phrase);
  expect(out).toContain("Live search on Google Maps");
  expect(out).toContain("<article");
});

it("attributes unverified results separately and never links a provider-supplied URI", () => {
  const out = renderToStaticMarkup(<GoogleResults results={[{
    name: "Test", address: "Test town", lat: 10, lng: 76, providerId: "1", km: "1.4",
    mapsUri: "https://example.invalid/", accessibility: null,
  }]} />);
  expect(out).toContain("Results from Google Maps");
  expect(out).toContain("Not verified by Sva");
  expect(out).toContain("Straight-line distance about 1.4 km");
  expect(out).not.toContain("example.invalid");
});

const FAILURES = [
  ["503", "Live search unavailable", async () => Response.json({}, { status: 503 })],
  ["429", "Search limit reached", async () => Response.json({}, { status: 429 })],
  ["network error", "No connection", async () => { throw new TypeError("network"); }],
  ["malformed body", "Couldn’t read", async () => new Response("not json", { status: 200 })],
] as const;

const articles = (html: string) => html.split("<article").length - 1;

it.each(FAILURES)("a %s reply shows its own message and keeps the bundled list", async (_label, phrase, reply) => {
  grant({ profileId: "synthetic", feature: "places_live", route: "google_places", noticeVersion: 1 });
  vi.stubGlobal("fetch", vi.fn(reply));
  try {
    const result = await searchLive({ category: "district_hospital", near: null, locality: "Test town" }, new AbortController().signal, "synthetic");
    if (result.ok) throw new Error("expected a failure");
    const bundled = renderToStaticMarkup(<PlacesContent initialSearch="?category=district_hospital" />);
    const out = renderToStaticMarkup(<><PlacesContent initialSearch="?category=district_hospital" /><LiveNotice reason={result.reason} /></>);
    expect(out).toContain(phrase);
    for (const [, other] of FAILURES) if (other !== phrase) expect(out).not.toContain(other);
    expect(articles(bundled)).toBeGreaterThan(0);
    expect(articles(out)).toBe(articles(bundled));
  } finally { vi.unstubAllGlobals(); revokeAll(); }
});

it("renders the four failure messages as distinct text", () => {
  const texts = (["unavailable", "rate_limited", "offline", "invalid"] as const)
    .map((reason) => renderToStaticMarkup(<LiveNotice reason={reason} />));
  expect(new Set(texts).size).toBe(4);
});

it("keeps live search in its own section after the bundled list, never mixed into it", () => {
  const out = renderToStaticMarkup(<PlacesContent initialSearch="?category=district_hospital" />);
  const live = out.indexOf("<section class=\"card glass stack\" aria-label=\"Live search on Google Maps\">");
  expect(live).toBeGreaterThan(-1);
  expect(out.lastIndexOf("<article")).toBeLessThan(live);
  const bundled = out.slice(0, live);
  expect(bundled).not.toContain("Google Maps");
  const results = renderToStaticMarkup(<GoogleResults results={[{
    name: "Test", address: "Test town", lat: null, lng: null, providerId: "1", mapsUri: null, accessibility: null,
  }]} />);
  expect(results.indexOf("Results from Google Maps")).toBeLessThan(results.indexOf("<article"));
  expect(results).not.toContain("Straight-line distance");
});
