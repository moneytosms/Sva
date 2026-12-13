import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AgentCardView } from "./AgentCardView";

vi.mock("@/lib/i18n/context", () => ({ useT: () => (key: string) => key }));

describe("AgentCardView places empty handoff", () => {
  it("renders a primary map search button and wheelchair note when accessible was asked", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "places",
          category: "public_toilet",
          district: "kottayam",
          href: "/help/places?category=public_toilet&district=kottayam",
          accessibleMatched: false,
          handoffUrl: "https://www.google.com/maps/search/?api=1&query=public+toilet%2C+kottayam%2C+Kerala",
          items: [],
        }}
      />,
    );
    expect(html).toContain("voiceMode.placesNone");
    expect(html).toContain("voiceMode.searchMap");
    expect(html).toContain("button button-primary button-large button-block");
    expect(html).toContain("https://www.google.com/maps/search/?api=1&amp;query=public+toilet%2C+kottayam%2C+Kerala");
    expect(html).toContain("voiceMode.mapAccessUnknown");
  });

  it("omits the wheelchair note when accessible was not asked", () => {
    const html = renderToStaticMarkup(
      <AgentCardView
        card={{
          kind: "places",
          category: "diagnostic_lab",
          district: null,
          href: "/help/places?category=diagnostic_lab",
          accessibleMatched: null,
          handoffUrl: "https://nabl-india.org/lab-accreditation-rds/",
          items: [],
        }}
      />,
    );
    expect(html).toContain("voiceMode.searchMap");
    expect(html).not.toContain("voiceMode.mapAccessUnknown");
  });
});
