import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlacesContent } from "@/components/civic/Places";
import { DestinationContent } from "@/components/civic/places/DestinationPreview";
import { HospitalDetails } from "@/components/civic/places/HospitalDetails";
import { directionsUrl, isSafeMapsUrl } from "@/lib/civic/maps";
import type { Place } from "@/lib/civic/placeSchema";
import { MESSAGES } from "@/lib/i18n/all";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { SessionManager } from "@/lib/session/session";

const fixture = vi.hoisted(() => ({ places: null as Place[] | null }));

vi.mock("@/lib/civic/places", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/civic/places")>();
  return { ...actual, filterPlaces: (...args: Parameters<typeof actual.filterPlaces>) => fixture.places ?? actual.filterPlaces(...args) };
});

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

// Synthetic records only: no real hospital, phone or address.
function hospital(overrides: Partial<Place> = {}): Place {
  return {
    id: "synthetic-hospital-1",
    name: "Synthetic District Hospital",
    category: "district_hospital",
    district: "kollam",
    address: "Synthetic Road, Kollam",
    phone: null,
    hours: null,
    lat: 8.8932,
    lng: 76.6141,
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Synthetic",
    lastVerified: "2026-12-01",
    sourceTitle: "Synthetic source",
    sourceUrl: "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf",
    ...overrides,
  };
}

afterEach(() => {
  fixture.places = null;
});

describe("hospital emergency department evidence", () => {
  it("never claims an emergency department when the record has none", () => {
    const html = renderEn(<HospitalDetails place={hospital()} />);
    expect(html).toContain("Emergency department not confirmed. Call ahead or dial 112 in an emergency.");
    expect(html).toContain("112");
    expect(html).not.toContain("Emergency department available");
    expect(html).not.toContain("No emergency department listed");
  });

  it("treats an explicit unknown claim the same as an absent one", () => {
    const html = renderEn(
      <HospitalDetails place={hospital({ emergencyDepartment: { value: "unknown", sourceUrl: null, checked: null } })} />,
    );
    expect(html).toContain("Emergency department not confirmed.");
    expect(html).not.toContain("Emergency department available");
  });

  it("shows a yes claim with its source host, check date and source link", () => {
    const html = renderEn(
      <HospitalDetails
        place={hospital({
          emergencyDepartment: {
            value: "yes",
            sourceUrl: "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf",
            checked: "2026-11-20",
          },
        })}
      />,
    );
    expect(html).toContain("Emergency department: listed by dhs.kerala.gov.in, checked 2026-11-20");
    expect(html).toContain('href="https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf"');
    expect(html).not.toContain("not confirmed");
  });

  it("shows a no claim as no emergency department listed", () => {
    const html = renderEn(
      <HospitalDetails
        place={hospital({
          emergencyDepartment: {
            value: "no",
            sourceUrl: "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf",
            checked: "2026-11-20",
          },
        })}
      />,
    );
    expect(html).toContain("No emergency department listed");
    expect(html).not.toContain("Emergency department available");
  });
});

describe("destination preview", () => {
  it("opens the exact builder URL for a place with coordinates", () => {
    const place = hospital();
    const html = renderEn(<DestinationContent place={place} onClose={() => undefined} />);
    const href = directionsUrl(place);
    expect(isSafeMapsUrl(href)).toBe(true);
    expect(html).toContain(`href="${href.replaceAll("&", "&amp;")}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Opens Google Maps, outside Sva. Only this place&#x27;s name and location are sent.");
  });

  it("sends only the name and address as destination when coordinates are null", () => {
    const place = hospital({ lat: null, lng: null, name: "Synthetic Jan Aushadhi", address: "Synthetic Market, Kottayam" });
    const href = directionsUrl(place);
    expect(new URL(href).searchParams.get("destination")).toBe("Synthetic Jan Aushadhi, Synthetic Market, Kottayam");
    expect(new URL(href).searchParams.getAll("api")).toEqual(["1"]);
    expect(renderEn(<DestinationContent place={place} onClose={() => undefined} />)).toContain(
      href.replaceAll("&", "&amp;"),
    );
  });
});

describe("place cards", () => {
  it("renders two same-name places from different districts with their own address and district", () => {
    fixture.places = [
      hospital({ id: "synthetic-a", district: "kollam", address: "Synthetic Road, Kollam" }),
      hospital({ id: "synthetic-b", district: "wayanad", address: "Synthetic Road, Kalpetta" }),
    ];
    const html = renderEn(<PlacesContent />);
    expect(html.match(/<h2 lang="en">Synthetic District Hospital<\/h2>/g)).toHaveLength(2);
    expect(html).toContain("<p lang=\"en\">Synthetic Road, Kollam</p>");
    expect(html).toContain("<p lang=\"en\">Synthetic Road, Kalpetta</p>");
    expect(html).toContain("District hospitals · Kollam");
    expect(html).toContain("District hospitals · Wayanad");
  });

  it("states the source and marks missing phone and hours instead of leaving them blank", () => {
    fixture.places = [hospital({ phone: null, hours: null })];
    const html = renderEn(<PlacesContent />);
    expect(html).toContain("From Sva&#x27;s checked list. Last verified 2026-12-01.");
    expect(html).toContain("Phone not published. Check the source.");
    expect(html).toContain("Hours not published. Call ahead.");
    expect(html).not.toContain("tel:");
  });

  it("shows the phone as a tel link and hours when published", () => {
    fixture.places = [hospital({ phone: "+91 00000 00000", hours: "Synthetic 9-5" })];
    const html = renderEn(<PlacesContent />);
    expect(html).toContain('href="tel:+91 00000 00000"');
    expect(html).toContain("Hours: Synthetic 9-5");
    expect(html).not.toContain("Phone not published.");
    expect(html).not.toContain("Hours not published.");
  });
});
