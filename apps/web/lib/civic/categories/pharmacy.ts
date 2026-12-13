import data from "@/content/places/pharmacies.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["jan_aushadhi", "pharmacy_24x7"] as const;

export const pharmacy: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [
    { id: "pmbi_locator", url: "https://janaushadhi.gov.in/locate-kendra" },
  ],
};
