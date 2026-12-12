import { describe, expect, it } from "vitest";
import { LivePlace, PlacesSearchRequest, PlacesSearchResponse } from "../src/index";

describe("places contracts", () => {
  it("accepts a valid near search within the Kerala box", () => {
    const parsed = PlacesSearchRequest.parse({
      category: "district_hospital",
      near: { lat: 9.93, lng: 76.26 },
      locality: null,
    });
    expect(parsed).toEqual({
      category: "district_hospital",
      near: { lat: 9.93, lng: 76.26 },
      locality: null,
    });
  });

  it("accepts and trims a valid locality search", () => {
    const parsed = PlacesSearchRequest.parse({
      category: "public_toilet",
      near: null,
      locality: "  Ernakulam  ",
    });
    expect(parsed.locality).toBe("Ernakulam");
  });

  it("rejects requests with both near and locality", () => {
    const r = PlacesSearchRequest.safeParse({
      category: "pharmacy",
      near: { lat: 10.5, lng: 76.2 },
      locality: "Thrissur",
    });
    expect(r.success).toBe(false);
  });

  it("rejects requests with neither near nor locality", () => {
    const r = PlacesSearchRequest.safeParse({
      category: "diagnostic_lab",
      near: null,
      locality: null,
    });
    expect(r.success).toBe(false);
  });

  it("rejects coordinates outside the Kerala bounding box such as lat 40", () => {
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: { lat: 40, lng: 76.2 },
        locality: null,
      }).success,
    ).toBe(false);
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: { lat: 10, lng: 78 },
        locality: null,
      }).success,
    ).toBe(false);
  });

  it("rejects unknown keys on request, near, place, and response", () => {
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: null,
        locality: "Kochi",
        extra: "nope",
      }).success,
    ).toBe(false);
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: { lat: 10, lng: 76, extra: 1 },
        locality: null,
      }).success,
    ).toBe(false);
    expect(
      LivePlace.safeParse({
        providerId: "p1",
        name: "Test Pharmacy",
        address: "MG Road",
        lat: 9.93,
        lng: 76.26,
        mapsUri: "https://maps.google.com/?cid=1",
        accessibility: null,
        extra: true,
      }).success,
    ).toBe(false);
    expect(
      PlacesSearchResponse.safeParse({
        provider: "google_places",
        fetchedAt: "2026-01-01T00:00:00.000Z",
        results: [],
        extra: 1,
      }).success,
    ).toBe(false);
  });

  it("rejects locality over 80 characters or under 2 characters after trim", () => {
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: null,
        locality: "a".repeat(81),
      }).success,
    ).toBe(false);
    expect(
      PlacesSearchRequest.safeParse({
        category: "pharmacy",
        near: null,
        locality: "  x  ",
      }).success,
    ).toBe(false);
  });

  it("validates responses with and without accessibility details", () => {
    const res = PlacesSearchResponse.parse({
      provider: "google_places",
      fetchedAt: "2026-01-01T00:00:00.000Z",
      results: [
        {
          providerId: "place-1",
          name: "Public Restroom",
          address: "Fort Kochi",
          lat: 9.96,
          lng: 76.24,
          mapsUri: "https://maps.google.com/?cid=123",
          accessibility: { entrance: "yes", parking: "no", seating: "unknown", toilet: "yes" },
        },
      ],
    });
    expect(res.results).toHaveLength(1);
  });
});
