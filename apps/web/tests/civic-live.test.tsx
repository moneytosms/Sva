import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GoogleResults, LiveNotice, LiveResults } from "@/components/civic/LiveResults";
import { PlacesContent } from "@/components/civic/Places";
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
