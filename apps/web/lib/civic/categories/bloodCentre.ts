import data from "@/content/places/blood-centres.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["blood_centre"] as const;

export const bloodCentre: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [],
};
