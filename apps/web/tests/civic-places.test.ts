import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import jsonSchema from "@/content/places/places.schema.json";
import { Place, PlacesDataset } from "@/lib/civic/placeSchema";
import { filterPlaces, haversineKm, KERALA_DISTRICTS, PLACES } from "@/lib/civic/places";

const data = { schema: 1, places: PLACES };
const optionalEvidence = ["emergencyDepartment", "accessibility", "accreditation", "cleanliness"];

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const sourceFile = new URL("../content/places/places.schema.json", import.meta.url);

describe("curated Kerala places", () => {
  it("matches the strict schema and keeps source-backed verification metadata", () => {
    const parsed = PlacesDataset.parse(data);
    expect(parsed.places.length).toBeGreaterThanOrEqual(30);
    expect(parsed.places.length).toBeLessThanOrEqual(60);
    expect(new Set(parsed.places.map(({ id }) => id)).size).toBe(parsed.places.length);

    for (const place of parsed.places) {
      expect(Place.safeParse(place).success).toBe(true);
      expect(place.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(place.lastVerified <= today).toBe(true);
      expect(place.sourceUrl.startsWith("https://")).toBe(true);
      expect(place.mapUrl.startsWith("https://") || place.mapUrl.startsWith("geo:")).toBe(true);
      expect((place.lat === null) === (place.lng === null)).toBe(true);
      if (place.lat !== null && place.lng !== null) {
        expect(place.lat).toBeGreaterThanOrEqual(8);
        expect(place.lat).toBeLessThanOrEqual(13);
        expect(place.lng).toBeGreaterThanOrEqual(74.5);
        expect(place.lng).toBeLessThanOrEqual(77.5);
      }
    }

    const placeJsonSchema = jsonSchema.properties.places.items;
    const schemaKeys = Object.keys(placeJsonSchema.properties).sort();
    expect(schemaKeys).toEqual(Object.keys(Place.shape).sort());
    expect([...placeJsonSchema.required].sort()).toEqual(schemaKeys.filter((key) => !optionalEvidence.includes(key)));
    expect(JSON.parse(readFileSync(sourceFile, "utf8"))).toEqual(jsonSchema);
    expect(PlacesDataset.safeParse({
      schema: 1,
      places: [{ ...parsed.places[0], lastVerified: undefined }],
    }).success).toBe(false);
  });

  it("exports all districts and filters by district, category, and text", () => {
    expect(KERALA_DISTRICTS).toHaveLength(14);
    expect(filterPlaces({ district: "kollam" }).every(({ district }) => district === "kollam")).toBe(true);
    expect(filterPlaces({ category: "blood_centre" }).every(({ category }) => category === "blood_centre")).toBe(true);
    expect(filterPlaces({ query: "parippally" }).some(({ address }) => address.toLowerCase().includes("parippally"))).toBe(true);
    expect(filterPlaces({ district: "thrissur", category: "pharmacy_24x7" }).length).toBeGreaterThan(0);
    expect(PLACES.length).toBeGreaterThanOrEqual(30);
  });

  it("calculates distance in kilometers and keeps unlocated places last", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBe(111.2);
    const sorted = filterPlaces({ near: { lat: 8.5353544, lng: 76.9673732 } });
    expect(sorted[0].id).toBe("district-model-hospital-peroorkada");
    const located = sorted.findIndex(({ lat }) => lat === null);
    if (located >= 0) expect(sorted.slice(located).every(({ lat, lng }) => lat === null && lng === null)).toBe(true);
  });
});
