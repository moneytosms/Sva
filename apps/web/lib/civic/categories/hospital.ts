import data from "@/content/places/hospitals.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["district_hospital"] as const;

export const hospital: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [],
};
