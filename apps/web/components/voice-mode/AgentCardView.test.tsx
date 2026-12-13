import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AgentCardView } from "./AgentCardView";

vi.mock("@/lib/i18n/context", () => ({ useT: () => (key: string) => key }));
vi.mock("@/components/ProfileProvider", () => ({
  useSession: () => ({ id: "session", profileId: "profile", signal: new AbortController().signal }),
  useProfiles: () => ({ session: { guard: async (_s: unknown, p: Promise<unknown>) => p, commit: async (_s: unknown, w: () => Promise<unknown>) => w() }, active: { id: "profile", timezone: "Asia/Kolkata" }, plans: null, doses: null }),
}));

describe("AgentCardView places", () => {
  it("renders a primary map search button and wheelchair note when accessible was asked", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "places",
          category: "public_toilet",
          district: "kottayam",
          href: "/help/places?category=public_toilet&district=kottayam",
          accessibleMatched: false,
          needsLiveConsent: true,
          handoffUrl: "https://www.google.com/maps/search/?api=1&query=public+toilet%2C+kottayam%2C+Kerala",
          items: [],
        }}
      />,
    );
    expect(html).toContain("voiceMode.placesNone");
    expect(html).toContain("placesLive.title");
    expect(html).toContain("voiceMode.searchMap");
    expect(html).toContain("button button-primary button-large button-block");
    expect(html).toContain("https://www.google.com/maps/search/?api=1&amp;query=public+toilet%2C+kottayam%2C+Kerala");
    expect(html).toContain("voiceMode.mapAccessUnknown");
  });

  it("renders live results with distance, accessibility evidence, and Directions button", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "places",
          category: "public_toilet",
          district: "kottayam",
          href: "/help/places?category=public_toilet&district=kottayam",
          accessibleMatched: false,
          liveResults: [
            {
              providerId: "g-1",
              name: "Kottayam Public Washroom",
              address: "Baker Junction, Kottayam",
              lat: 9.5916,
              lng: 76.5222,
              mapsUri: "https://maps.google.com/?cid=1",
              km: "0.4",
              accessibility: { entrance: "yes", parking: "unknown", seating: "unknown", toilet: "yes" },
            },
          ],
          items: [],
        }}
      />,
    );
    expect(html).toContain("placesLive.attribution");
    expect(html).toContain("Kottayam Public Washroom");
    expect(html).toContain("placesLive.distance");
    expect(html).toContain("placesToilet.toilet");
    expect(html).toContain("placesToilet.yes");
    expect(html).toContain("https://www.google.com/maps/dir/?api=1&amp;destination=9.5916%2C76.5222");
  });

  it("renders bundled places with Directions and Call buttons", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "places",
          category: "district_hospital",
          district: "kottayam",
          href: "/help/places?category=district_hospital&district=kottayam",
          accessibleMatched: null,
          items: [
            {
              id: "hosp-1",
              name: "General Hospital Kottayam",
              address: "Kottayam",
              phone: "+91 481 256 3611",
              hours: "24 hours",
              mapUrl: "https://www.google.com/maps/dir/?api=1&destination=9.5916,76.5222",
            },
          ],
        }}
      />,
    );
    expect(html).toContain("General Hospital Kottayam");
    expect(html).toContain("places.preview.open");
    expect(html).toContain("tel:+914812563611");
  });
});

describe("AgentCardView today doses", () => {
  it("renders inline Taken and Snooze buttons for open doses", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "today",
          items: [
            { occurrenceId: "occ-1", medicationId: "med-1", name: "Metformin", dose: "500 mg", time: "08:00", state: "due" },
          ],
        }}
      />,
    );
    expect(html).toContain("Metformin");
    expect(html).toContain("today.dose.takenWord");
    expect(html).toContain("today.dose.snooze");
  });
});
