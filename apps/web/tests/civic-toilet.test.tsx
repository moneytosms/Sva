import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GoogleResults } from "@/components/civic/LiveResults";
import { ToiletDetails, ToiletHandoffs } from "@/components/civic/places/ToiletDetails";
import { searchUrl } from "@/lib/civic/maps";
import type { Place } from "@/lib/civic/placeSchema";
import { createT } from "@/lib/i18n/t";

vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const today = new Date("2026-05-11T00:00:00Z");
const sourceUrl = "https://example.invalid/report";
const place: Place = {
  id: "test", name: "Test Toilet Block A", category: "public_toilet", district: "kottayam",
  address: "Test road", phone: null, hours: null, lat: null, lng: null,
  mapUrl: searchUrl("public toilet"), lastVerified: "2026-05-01", sourceTitle: "Test", sourceUrl,
};
const checked = { checked: "2026-05-01", sourceUrl };
const unknown = { value: "unknown", sourceUrl: null, checked: null } as const;
const accessibility = {
  entrance: { ...checked, value: "yes" }, parking: unknown, seating: unknown, toilet: { ...checked, value: "no" },
} as const;

it("never hides missing evidence", () => {
  const out = render(<ToiletDetails place={place} today={today} />);
  expect(out.match(/Not known/g)).toHaveLength(4);
  expect(out).toContain("Cleanliness unknown");
  expect(out).not.toContain("Call");
});

it("distinguishes each checked feature and suggests calling about unknown access", () => {
  const out = render(<ToiletDetails place={{ ...place, accessibility, phone: "0000" }} today={today} />);
  expect(out.match(/Not known/g)).toHaveLength(2);
  expect(out.match(/checked 2026-05-01/g)).toHaveLength(2);
  const text = out.replace(/<[^>]*>/g, "");
  expect(text).toContain("Step-free entrance: Yes");
  expect(text).toContain("Accessible toilet: No");
  expect(text).toContain("Access not fully known. Call 0000 before you go.");
});

it("links a five-day-old report but hides a forty-day-old one", () => {
  const show = (observed: string) => render(<ToiletDetails place={{
    ...place, cleanliness: { observed, sourceTitle: "Test inspection", sourceUrl },
  }} today={today} />);
  expect(show("2026-04-01")).toContain("Cleanliness unknown");
  expect(show("2026-04-01")).not.toContain(sourceUrl);
  expect(show("2026-05-06")).toContain("Cleanliness reported on 2026-05-06 by Test inspection");
  expect(show("2026-05-06")).toContain(sourceUrl);
});

it("attributes live yes/no separately, without ratings or a cleanliness verdict", () => {
  const out = render(<GoogleResults results={[{
    name: "Test Toilet Block B", address: "Test road", lat: null, lng: null, providerId: "test", mapsUri: null,
    accessibility: { entrance: "yes", parking: "unknown", seating: "unknown", toilet: "no" },
  }]} />);
  expect(out.match(/<dt\b/g)).toHaveLength(4);
  expect(out).toContain("Yes (Google Maps)");
  expect(out).toContain("No (Google Maps)");
  expect(out).toContain("Cleanliness unknown");
  expect(out).not.toMatch(/\bclean\b|★|⭐|rating/i);
});

it("offers only a fixed Maps search without coordinates", () => {
  const html = render(<ToiletHandoffs />);
  expect(html).toContain("Search public toilets on Google Maps");
  expect(html.replaceAll("&amp;", "&")).toContain(searchUrl("public toilet"));
});
