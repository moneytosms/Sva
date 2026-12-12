import { z } from "zod";

export const LiveCategory = z.enum(["district_hospital", "pharmacy", "diagnostic_lab", "public_toilet"]);
export type LiveCategory = z.infer<typeof LiveCategory>;

// Kerala bounding box; client rounds coordinates to 2 decimal places before sending.
const Near = z.strictObject({
  lat: z.number().min(8).max(13),
  lng: z.number().min(74.5).max(77.5),
});

export const PlacesSearchRequest = z
  .strictObject({
    category: LiveCategory,
    near: Near.nullable(),
    locality: z.string().trim().min(2).max(80).nullable(),
  })
  .refine((r) => (r.near === null) !== (r.locality === null), "exactly one of near or locality");
export type PlacesSearchRequest = z.infer<typeof PlacesSearchRequest>;

const Tri = z.enum(["yes", "no", "unknown"]);
export type AccessibilityTri = z.infer<typeof Tri>;

export const LivePlace = z.strictObject({
  providerId: z.string().min(1).max(300),
  name: z.string().min(1).max(200),
  address: z.string().max(300),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  mapsUri: z.url().nullable(),
  accessibility: z.strictObject({ entrance: Tri, parking: Tri, seating: Tri, toilet: Tri }).nullable(),
});
export type LivePlace = z.infer<typeof LivePlace>;

export const PlacesSearchResponse = z.strictObject({
  provider: z.literal("google_places"),
  fetchedAt: z.iso.datetime(),
  results: z.array(LivePlace).max(10),
});
export type PlacesSearchResponse = z.infer<typeof PlacesSearchResponse>;
