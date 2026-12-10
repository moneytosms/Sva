import { z } from "zod";

export const KERALA_DISTRICTS = [
  "thiruvananthapuram",
  "kollam",
  "pathanamthitta",
  "alappuzha",
  "kottayam",
  "idukki",
  "ernakulam",
  "thrissur",
  "palakkad",
  "malappuram",
  "kozhikode",
  "wayanad",
  "kannur",
  "kasaragod",
] as const;

export const District = z.enum(KERALA_DISTRICTS);
export type District = z.infer<typeof District>;

export const PlaceCategory = z.enum(["district_hospital", "blood_centre", "jan_aushadhi", "pharmacy_24x7"]);
export type PlaceCategory = z.infer<typeof PlaceCategory>;

const Coordinates = z.number().min(8).max(13);
const Longitude = z.number().min(74.5).max(77.5);

export const Place = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  category: PlaceCategory,
  district: District,
  address: z.string().min(1),
  phone: z.string().nullable(),
  hours: z.string().nullable(),
  lat: Coordinates.nullable(),
  lng: Longitude.nullable(),
  mapUrl: z.string().refine((value) => value.startsWith("https://") || value.startsWith("geo:")),
  lastVerified: z.iso.date(),
  sourceTitle: z.string().min(1),
  sourceUrl: z.url().refine((value) => value.startsWith("https://")),
}).superRefine((place, ctx) => {
  if ((place.lat === null) !== (place.lng === null)) {
    ctx.addIssue({ code: "custom", message: "Latitude and longitude must both be set or both be null" });
  }
});
export type Place = z.infer<typeof Place>;

export const PlacesDataset = z.strictObject({ schema: z.literal(1), places: z.array(Place) });
export type PlacesDataset = z.infer<typeof PlacesDataset>;
