import data from "@/content/places/blood-centres.json";
import { parseCategoryPlaces, type CategoryModule } from "./types";

const categories = ["blood_centre"] as const;

export const bloodCentre: CategoryModule = {
  categories,
  places: parseCategoryPlaces(data, categories),
  handoffs: [
    { id: "eraktkosh", url: "https://eraktkosh.mohfw.gov.in/" },
    { id: "ksacs_bts", url: "https://ksacs.kerala.gov.in/en/blood-transfusion-services/" },
  ],
};
