import {
  LivePlace,
  PlacesSearchRequest,
  PlacesSearchResponse,
  type AccessibilityTri,
  type LiveCategory,
} from "@sva/contracts";
import { z } from "zod";

export const PLACES_TIMEOUT_MS = 8_000;
const NEARBY_URL = "https://places.googleapis.com/v1/places:searchNearby";
const TEXT_URL = "https://places.googleapis.com/v1/places:searchText";
const NEARBY_RADIUS_METERS = 5000;
const MAX_RESULTS = 10;

const BASE_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri";
const TOILET_FIELD_MASK = `${BASE_FIELD_MASK},places.accessibilityOptions`;

// Confirmed in Places API (New) Place Types Table A.
const PLACE_TYPE: Record<LiveCategory, string> = {
  district_hospital: "hospital",
  pharmacy: "pharmacy",
  diagnostic_lab: "medical_lab",
  public_toilet: "public_bathroom",
};

const TEXT_PHRASE: Record<LiveCategory, string> = {
  district_hospital: "hospital",
  pharmacy: "pharmacy",
  diagnostic_lab: "diagnostic lab",
  public_toilet: "public toilet",
};

export class PlacesUnavailable extends Error {
  constructor(message = "Place search unavailable", opts?: { cause?: unknown }) {
    super(message, opts);
    this.name = "PlacesUnavailable";
  }
}

export interface PlacesClient {
  search(req: PlacesSearchRequest, signal?: AbortSignal): Promise<PlacesSearchResponse>;
}

const GoogleAccessibility = z.object({
  wheelchairAccessibleEntrance: z.boolean().optional(),
  wheelchairAccessibleParking: z.boolean().optional(),
  wheelchairAccessibleSeating: z.boolean().optional(),
  wheelchairAccessibleRestroom: z.boolean().optional(),
});

const GooglePlace = z.object({
  id: z.string().min(1).max(300),
  displayName: z.object({ text: z.string().min(1) }),
  formattedAddress: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
  googleMapsUri: z.url().optional(),
  accessibilityOptions: GoogleAccessibility.optional(),
});

// Places API (New) omits `places` when zero results match, returning `{}`.
const GooglePlacesReply = z.strictObject({
  places: z.array(GooglePlace).optional(),
});

type Transport = typeof fetch;

function toTri(value: boolean | undefined): AccessibilityTri {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "unknown";
}

function clipCodePoints(text: string, max: number): string {
  const cps = Array.from(text);
  return cps.length <= max ? text : cps.slice(0, max).join("");
}

export function createPlacesClient(apiKey: string, request: Transport = fetch): PlacesClient {
  return {
    async search(req: PlacesSearchRequest, signal?: AbortSignal): Promise<PlacesSearchResponse> {
      const url = req.near !== null ? NEARBY_URL : TEXT_URL;
      const body =
        req.near !== null
          ? {
              includedTypes: [PLACE_TYPE[req.category]],
              maxResultCount: MAX_RESULTS,
              locationRestriction: {
                circle: {
                  center: { latitude: req.near.lat, longitude: req.near.lng },
                  radius: NEARBY_RADIUS_METERS,
                },
              },
            }
          : {
              textQuery: `${TEXT_PHRASE[req.category]} in ${(req.locality ?? "").trim()}, Kerala`,
              pageSize: MAX_RESULTS,
            };

      const fieldMask = req.category === "public_toilet" ? TOILET_FIELD_MASK : BASE_FIELD_MASK;
      const controller = new AbortController();
      const onExternalAbort = () => controller.abort(signal?.reason);
      if (signal) {
        if (signal.aborted) {
          controller.abort(signal.reason);
        } else {
          signal.addEventListener("abort", onExternalAbort, { once: true });
        }
      }
      const timer = setTimeout(
        () => controller.abort(new DOMException("Places request timed out", "TimeoutError")),
        PLACES_TIMEOUT_MS,
      );

      try {
        const response = await request(url, {
          method: "POST",
          redirect: "error",
          signal: controller.signal,
          headers: {
            "content-type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": fieldMask,
          },
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          throw new PlacesUnavailable();
        }
        const payload: unknown = await response.json();
        const parsed = GooglePlacesReply.safeParse(payload);
        if (!parsed.success) {
          throw new PlacesUnavailable();
        }
        const results = (parsed.data.places ?? []).slice(0, MAX_RESULTS).map((place) => {
          const accessibility =
            req.category === "public_toilet"
              ? {
                  entrance: toTri(place.accessibilityOptions?.wheelchairAccessibleEntrance),
                  parking: toTri(place.accessibilityOptions?.wheelchairAccessibleParking),
                  seating: toTri(place.accessibilityOptions?.wheelchairAccessibleSeating),
                  toilet: toTri(place.accessibilityOptions?.wheelchairAccessibleRestroom),
                }
              : null;
          return LivePlace.parse({
            providerId: place.id,
            name: clipCodePoints(place.displayName.text, 200),
            address: clipCodePoints(place.formattedAddress ?? "", 300),
            lat: place.location?.latitude ?? null,
            lng: place.location?.longitude ?? null,
            mapsUri: place.googleMapsUri ?? null,
            accessibility,
          });
        });
        return PlacesSearchResponse.parse({
          provider: "google_places",
          fetchedAt: new Date().toISOString(),
          results,
        });
      } catch (error) {
        if (error instanceof PlacesUnavailable) throw error;
        throw new PlacesUnavailable("Place search unavailable", { cause: error });
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onExternalAbort);
      }
    },
  };
}
