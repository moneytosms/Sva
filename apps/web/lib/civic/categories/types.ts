import { PlacesDataset } from "../placeSchema";
import type { Place, PlaceCategory } from "../placeSchema";

export type OfficialHandoff = { id: string; url: string }; // https only; label lives in the category's UI
export type CategoryModule = { categories: readonly PlaceCategory[]; places: readonly Place[]; handoffs: readonly OfficialHandoff[] };

// Checked here, not per module, so a misfiled place cannot ship in the wrong category.
export function parseCategoryPlaces(data: unknown, categories: readonly PlaceCategory[]): readonly Place[] {
  const { places } = PlacesDataset.parse(data);
  for (const place of places) {
    if (!categories.includes(place.category)) {
      throw new Error(`Place ${place.id} has category ${place.category}, which this module does not list`);
    }
  }
  return places;
}
