import { searchUrl } from "../maps";
import data from "@/content/places/toilets.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["public_toilet"] as const;

export const toilet: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [{ id: "toilet_search", url: searchUrl("public toilet") }],
};
