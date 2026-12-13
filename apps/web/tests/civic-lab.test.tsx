import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Place } from "@/lib/civic/placeSchema";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { DiagnosticLabDetails, DiagnosticLabHandoffs } from "@/components/civic/places/DiagnosticLabDetails";

const place: Place = {
  id: "synthetic", name: "Synthetic", category: "diagnostic_lab", district: "kottayam",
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

const today = new Date("2026-05-01T00:00:00+05:30");
function card(validUntil?: string) {
  const accreditation = validUntil ? {
    body: "NABL" as const, certificate: "TC-0000", validUntil, scopeUrl: "https://example.org/scope",
  } : undefined;
  const html = render(<DiagnosticLabDetails place={{ ...place, accreditation }} today={today} />);
  expect(html).toContain("Call ahead to confirm the test you need is offered.");
  expect(html).not.toMatch(/available|offers tests/i);
  return html;
}

it("directs unknown accreditation to NABL", () => {
  expect(card()).toContain("Accreditation not checked by Sva");
  expect(render(<DiagnosticLabHandoffs />)).toContain('href="https://nabl-india.org/lab-accreditation-rds/"');
});

it("does not present an expired scope as current", () => {
  const html = card("2026-04-30");
  expect(html).toContain("TC-0000 expired on 2026-04-30");
  expect(html).not.toContain("https://example.org/scope");
});

it("shows the scope through the last valid Indian calendar day", () => {
  const html = card("2026-05-01");
  expect(html).toContain("TC-0000, valid until 2026-05-01");
  expect(html).toContain('href="https://example.org/scope"');
});
