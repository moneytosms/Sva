import { describe, expect, it } from "vitest";
import { directionsUrl, isSafeMapsUrl, searchUrl, type MapsTarget } from "@/lib/civic/maps";

const samples: MapsTarget[] = [
  { name: "A", address: "B", lat: 8.5353544, lng: 76.9673732 },
  { name: "District Hospital", address: "Kollam 691001", lat: null, lng: null },
  { name: "  Jan Aushadhi Kendra  ", address: " Kottayam ", lat: null, lng: null },
  { name: "Blood Centre", address: "Thrissur", lat: 10.5276, lng: 76.2144 },
  { name: "Public toilet", address: "", lat: null, lng: null },
];

describe("directionsUrl", () => {
  it("uses six-decimal coordinates when both are set", () => {
    expect(directionsUrl({ name: "A", address: "B", lat: 8.5353544, lng: 76.9673732 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=8.535354%2C76.967373",
    );
  });

  it("falls back to trimmed name and address without coordinates", () => {
    const url = directionsUrl({ name: "District Hospital", address: "Kollam 691001", lat: null, lng: null });
    expect(new URL(url).searchParams.get("destination")).toBe("District Hospital, Kollam 691001");
  });

  it("drops empty parts and trims whitespace in the text fallback", () => {
    const url = directionsUrl({ name: "  Public toilet ", address: "  ", lat: null, lng: null });
    expect(new URL(url).searchParams.get("destination")).toBe("Public toilet");
  });
});

describe("searchUrl", () => {
  it("adds the locality and Kerala", () => {
    const query = new URL(searchUrl("Jan Aushadhi Kendra", "Kottayam")).searchParams.get("query");
    expect(query).toBe("Jan Aushadhi Kendra, Kottayam, Kerala");
  });

  it("adds Kerala when no locality is given", () => {
    const query = new URL(searchUrl("public toilet")).searchParams.get("query");
    expect(query).toBe("public toilet, Kerala");
  });
});

describe("isSafeMapsUrl", () => {
  it("accepts the outputs of both builders", () => {
    expect(isSafeMapsUrl(directionsUrl({ name: "A", address: "B", lat: 8.5, lng: 76.9 }))).toBe(true);
    expect(isSafeMapsUrl(searchUrl("public toilet"))).toBe(true);
  });

  it("rejects unsafe or off-shape URLs", () => {
    const unsafe = [
      "http://www.google.com/maps/dir/?api=1&destination=1,2",
      "https://maps.google.com.evil.in/maps/dir/?api=1",
      "https://www.google.com/maps/dir/?api=1&destination=x&note=fever",
      "geo:8.5,76.9",
      "javascript:alert(1)",
      "https://www.google.com/search?q=x",
      "https://www.google.com/maps/dir/?api=2&destination=x",
      "https://www.google.com/maps/dir/?destination=x",
      "https://www.google.com/maps/dir/?api=1",
      "https://www.google.com/maps/dir/?api=1&destination=",
      "https://www.google.com/maps/search/?api=1&destination=x",
      "https://user:pass@www.google.com/maps/dir/?api=1&destination=x",
      "https://www.google.com:8443/maps/dir/?api=1&destination=x",
      "https://www.google.com/maps/dir/?api=1&destination=x#fever",
      "not a url",
    ];
    for (const url of unsafe) expect(isSafeMapsUrl(url), url).toBe(false);
  });

  it("holds for every builder output across sample targets", () => {
    for (const target of samples) {
      expect(isSafeMapsUrl(directionsUrl(target))).toBe(true);
      expect(isSafeMapsUrl(searchUrl(target.name, target.address))).toBe(true);
    }
  });
});
