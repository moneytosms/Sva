import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Place } from "@/lib/civic/placeSchema";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { CategoryDetails, CategoryHandoffs } from "@/components/civic/places/registry";

const place: Place = {
  id: "synthetic", name: "Synthetic", category: "blood_centre", district: "kottayam",
  address: "Synthetic", phone: null, hours: null, lat: null, lng: null,
  mapUrl: "https://example.org/map", lastVerified: "2026-01-01",
  sourceTitle: "Synthetic directory", sourceUrl: "https://example.org/",
};

function render(node: ReactElement) {
  return renderToStaticMarkup(
    <LocaleProvider value={{ locale: "en-IN", t: createT("en-IN"), setOverrideLocale: () => undefined }}>
      {node}
    </LocaleProvider>,
  );
}

it("distinguishes a listing from supply and shares no data in official links", () => {
  const card = render(<CategoryDetails place={place} />);
  expect(card).toContain("not a live stock report");
  const links = render(<CategoryHandoffs category="blood_centre" />);
  expect([...links.matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual([
    "https://eraktkosh.mohfw.gov.in/",
    "https://ksacs.kerala.gov.in/en/blood-transfusion-services/",
  ]);
  expect(links.match(/noopener noreferrer/g)).toHaveLength(2);
  expect(links.match(/Opens an official government website/g)).toHaveLength(2);
  expect(card + links).not.toMatch(/available|in stock|units/i);
});
