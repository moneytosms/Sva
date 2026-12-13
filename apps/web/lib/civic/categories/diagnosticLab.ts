import data from "@/content/places/labs.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["diagnostic_lab"] as const;

export const diagnosticLab: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [
    { id: "nabl_search", url: "https://nabl-india.org/lab-accreditation-rds/" },
  ],
};
