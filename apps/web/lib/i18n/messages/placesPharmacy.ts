import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/placesPharmacy";
import { hi } from "./hi/placesPharmacy";
import { ml } from "./ml/placesPharmacy";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const placesPharmacy: FeatureCatalog<K> = { en, ml, hi };
