import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Place } from "@/lib/civic/placeSchema";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { PharmacyDetails } from "@/components/civic/places/PharmacyDetails";
import { CategoryHandoffs } from "@/components/civic/places/registry";
import { pharmacy } from "@/lib/civic/categories/pharmacy";

const place: Place = {
  id: "synthetic", name: "Synthetic", category: "pharmacy_24x7", district: "kottayam",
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

it("offers the official locator even with no local Kendras", () => {
  expect(pharmacy.places.filter(p => p.category === "jan_aushadhi")).toHaveLength(0);
  const html = render(<CategoryHandoffs category="jan_aushadhi" />);
  expect(html).toContain('href="https://janaushadhi.gov.in/locate-kendra"');
  expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  expect(html).toContain("Opens an official government website");
  const card = render(<PharmacyDetails place={{ ...place, category: "jan_aushadhi" }} />);
  expect(card).toContain("Medicines and prices can change");
  expect(card + html).not.toMatch(/in stock|available now|₹/i);
});

it("attributes listed hours without guessing when they are absent", () => {
  expect(render(<PharmacyDetails place={place} />)).toContain("Hours not published. Call ahead.");
  const html = render(<PharmacyDetails place={{ ...place, hours: "24 hours" }} />);
  expect(html).toContain("Listed as open 24 hours by Synthetic directory. Call ahead to confirm.");
});
