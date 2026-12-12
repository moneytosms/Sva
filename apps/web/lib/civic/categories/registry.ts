import type { PlaceCategory } from "../placeSchema";
import { bloodCentre } from "./bloodCentre";
import { diagnosticLab } from "./diagnosticLab";
import { hospital } from "./hospital";
import { pharmacy } from "./pharmacy";
import { toilet } from "./toilet";
import type { CategoryModule } from "./types";

export const CATEGORY_MODULES = [hospital, bloodCentre, pharmacy, diagnosticLab, toilet] as const;

export function moduleFor(category: PlaceCategory): CategoryModule {
  const found = CATEGORY_MODULES.find((group) => group.categories.includes(category));
  if (!found) throw new Error(`No category module lists ${category}`);
  return found;
}
