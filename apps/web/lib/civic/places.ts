import { CATEGORY_MODULES } from "./categories/registry";
import { KERALA_DISTRICTS } from "./placeSchema";
import type { District, Place, PlaceCategory } from "./placeSchema";

export { KERALA_DISTRICTS };
export type { District, Place, PlaceCategory };
export type Coordinates = { lat: number; lng: number };

export const PLACES: Place[] = CATEGORY_MODULES.flatMap((group) => [...group.places]);

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDistance = radians(b.lat - a.lat);
  const lngDistance = radians(b.lng - a.lng);
  const value =
    Math.sin(latDistance / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lngDistance / 2) ** 2;
  const boundedValue = Math.min(1, value);
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(boundedValue), Math.sqrt(1 - boundedValue)) * 10) / 10;
}

export function filterPlaces({
  district,
  category,
  query,
  near,
}: {
  district?: District;
  category?: PlaceCategory;
  query?: string;
  near?: Coordinates;
} = {}): Place[] {
  const normalizedQuery = query?.trim().toLocaleLowerCase();
  const filtered = PLACES.filter((place) =>
    (!district || place.district === district) &&
    (!category || place.category === category) &&
    (!normalizedQuery || `${place.name} ${place.address}`.toLocaleLowerCase().includes(normalizedQuery)),
  );

  if (!near) return filtered;
  return filtered.sort((a, b) => {
    const distanceA = a.lat === null || a.lng === null ? null : haversineKm(near, { lat: a.lat, lng: a.lng });
    const distanceB = b.lat === null || b.lng === null ? null : haversineKm(near, { lat: b.lat, lng: b.lng });
    if (distanceA === null) return distanceB === null ? 0 : 1;
    if (distanceB === null) return -1;
    return distanceA - distanceB;
  });
}
