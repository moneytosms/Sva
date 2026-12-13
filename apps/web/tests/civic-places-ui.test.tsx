import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Places, PlacesContent, readPlacesFilterParams } from "@/components/civic/Places";
import { CategoryDetails, CategoryHandoffs, useCategoryLabels } from "@/components/civic/places/registry";
import { filterPlaces } from "@/lib/civic/places";
import { PlaceCategory } from "@/lib/civic/placeSchema";
import { MESSAGES } from "@/lib/i18n/all";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { SessionManager } from "@/lib/session/session";

const sessionManager = new SessionManager("profile-1");
const activeSession = sessionManager.current();

vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({
    status: "ready",
    profiles: [],
    visible: [],
    owner: null,
    active: null,
    error: null,
    session: sessionManager,
  }),
  useSession: () => activeSession,
}));

function renderEn(node: ReactElement): string {
  return renderToStaticMarkup(
    <LocaleProvider value={{ locale: "en-IN", t: createT("en-IN", MESSAGES), setOverrideLocale: () => undefined }}>
      {node}
    </LocaleProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("places query parameter parsing", () => {
  it("accepts valid district and category enum values and ignores invalid ones", () => {
    expect(readPlacesFilterParams("?district=kottayam&category=blood_centre")).toEqual({
      district: "kottayam",
      category: "blood_centre",
    });
    expect(readPlacesFilterParams("?district=london&category=x")).toEqual({});
    expect(readPlacesFilterParams("?district=kottayam&category=x")).toEqual({
      district: "kottayam",
    });
    expect(readPlacesFilterParams("?category=jan_aushadhi")).toEqual({
      category: "jan_aushadhi",
    });
  });
});

describe("Places UI", () => {
  it("renders all six category radios in order with labels from their owning catalogs", () => {
    const html = renderEn(<Places />);
    const expectedLabels = [
      "All",
      "District hospitals",
      "Jan Aushadhi Kendras",
      "24x7 pharmacies",
      "Blood centres",
      "Diagnostic labs",
      "Public toilets",
    ];
    const radioLabels = [...html.matchAll(/<label class="choice"[^>]*><input type="radio" name="place-category"[^>]*\/>([^<]+)<\/label>/g)].map(
      (m) => m[1],
    );
    expect(radioLabels).toEqual(expectedLabels);
  });

  it("keeps existing hospital and blood-centre cards unchanged", () => {
    const html = renderEn(<Places />);
    const hospital = filterPlaces({ category: "district_hospital" })[0];
    const blood = filterPlaces({ category: "blood_centre" })[0];
    expect(html).toContain(`<h2 lang="en">${hospital.name}</h2>`);
    expect(html).toContain("District hospitals · ");
    expect(html).toContain(`<h2 lang="en">${blood.name}</h2>`);
    expect(html).toContain("Blood centres · ");
  });

  it("preselects both district and category for ?district=kottayam&category=blood_centre", () => {
    const html = renderEn(<PlacesContent initialSearch="?district=kottayam&category=blood_centre" />);
    expect(html).toMatch(/<option value="kottayam" selected="">Kottayam<\/option>/);
    expect(html).toMatch(/<input type="radio" name="place-category" checked=""\/>Blood centres/);
    const expected = filterPlaces({ district: "kottayam", category: "blood_centre" });
    expect(expected.length).toBeGreaterThan(0);
    expect(html.match(/<article class="card glass stack">/g)).toHaveLength(expected.length);
    for (const place of expected) {
      expect(html).toContain(place.name);
    }
  });

  it("ignores invalid query params ?district=london&category=x", () => {
    const html = renderEn(<PlacesContent initialSearch="?district=london&category=x" />);
    expect(html).toMatch(/<option value="" selected="">All districts<\/option>/);
    expect(html).toMatch(/<input type="radio" name="place-category" checked=""\/>All/);
    expect(html.match(/<article class="card glass stack">/g)).toHaveLength(filterPlaces().length);
  });

  it("shows empty state without throwing for ?category=jan_aushadhi with zero listings", () => {
    const html = renderEn(<PlacesContent initialSearch="?category=jan_aushadhi" />);
    expect(html).toMatch(/<input type="radio" name="place-category" checked=""\/>Jan Aushadhi Kendras/);
    expect(html).toContain("No verified place found for these filters yet.");
    expect(html.match(/<article class="card glass stack">/g)).toBeNull();
  });
});

describe("places category slot registry", () => {
  it("resolves six category labels and keeps official handoffs distinct", () => {
    let labels: Record<PlaceCategory, string> | undefined;
    function Probe() {
      labels = useCategoryLabels();
      return null;
    }
    renderEn(<Probe />);
    expect(labels).toEqual({
      district_hospital: "District hospitals",
      jan_aushadhi: "Jan Aushadhi Kendras",
      pharmacy_24x7: "24x7 pharmacies",
      blood_centre: "Blood centres",
      diagnostic_lab: "Diagnostic labs",
      public_toilet: "Public toilets",
    });

    const sample = filterPlaces()[0];
    const evidence: Record<PlaceCategory, string> = {
      district_hospital: "Emergency department not confirmed.",
      jan_aushadhi: "Jan Aushadhi Kendra.",
      pharmacy_24x7: "Hours not published.",
      blood_centre: "not a live stock report",
      diagnostic_lab: "Accreditation not checked by Sva.",
      public_toilet: "Cleanliness unknown",
    };
    const handoffs: Partial<Record<PlaceCategory, string>> = {
      jan_aushadhi: "https://janaushadhi.gov.in/locate-kendra",
      pharmacy_24x7: "https://janaushadhi.gov.in/locate-kendra",
      blood_centre: "https://eraktkosh.mohfw.gov.in/",
      diagnostic_lab: "https://nabl-india.org/lab-accreditation-rds/",
      public_toilet: "https://www.google.com/maps/search/?api=1&amp;query=public+toilet%2C+Kerala",
    };
    for (const category of PlaceCategory.options) {
      const details = renderEn(<CategoryDetails place={{ ...sample, category, hours: null }} />);
      if (evidence[category]) expect(details).toContain(evidence[category]);
      else expect(details).toBe("");
      const links = renderEn(<CategoryHandoffs category={category} />);
      if (handoffs[category]) expect(links).toContain(handoffs[category]);
      else expect(links).toBe("");
    }
  });
});
