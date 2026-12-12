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

export const PlaceCategory = z.enum([
  "district_hospital",
  "blood_centre",
  "jan_aushadhi",
  "pharmacy_24x7",
  "diagnostic_lab",
  "public_toilet",
]);
export type PlaceCategory = z.infer<typeof PlaceCategory>;

export const ClaimValue = z.enum(["yes", "no", "unknown"]);
// A documented yes/no needs its own source and check date; "unknown" carries none.
export const Claim = z.strictObject({
  value: ClaimValue,
  sourceUrl: z.url().refine((value) => value.startsWith("https://")).nullable(),
  checked: z.iso.date().nullable(),
}).superRefine((claim, ctx) => {
  const documented = claim.sourceUrl !== null && claim.checked !== null;
  const undocumented = claim.sourceUrl === null && claim.checked === null;
  if (claim.value === "unknown" ? !undocumented : !documented) {
    ctx.addIssue({ code: "custom", message: "A yes or no claim needs a source and check date; unknown needs neither" });
  }
});
export type Claim = z.infer<typeof Claim>;

export const Accessibility = z.strictObject({ entrance: Claim, parking: Claim, seating: Claim, toilet: Claim });
export type Accessibility = z.infer<typeof Accessibility>;

export const Accreditation = z.strictObject({
  body: z.literal("NABL"),
  certificate: z.string().min(1),
  validUntil: z.iso.date(),
  scopeUrl: z.url().refine((value) => value.startsWith("https://")),
});
export type Accreditation = z.infer<typeof Accreditation>;

export const Cleanliness = z.strictObject({
  observed: z.iso.date(),
  sourceTitle: z.string().min(1),
  sourceUrl: z.url().refine((value) => value.startsWith("https://")),
});
export type Cleanliness = z.infer<typeof Cleanliness>;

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
  // Absent means unknown; only documented evidence is ever written here.
  emergencyDepartment: Claim.optional(),
  accessibility: Accessibility.optional(),
  accreditation: Accreditation.optional(),
  cleanliness: Cleanliness.optional(),
}).superRefine((place, ctx) => {
  if ((place.lat === null) !== (place.lng === null)) {
    ctx.addIssue({ code: "custom", message: "Latitude and longitude must both be set or both be null" });
  }
});
export type Place = z.infer<typeof Place>;

export const PlacesDataset = z.strictObject({ schema: z.literal(1), places: z.array(Place) });
export type PlacesDataset = z.infer<typeof PlacesDataset>;
