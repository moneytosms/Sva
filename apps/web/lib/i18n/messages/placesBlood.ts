import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/placesBlood";
import { hi } from "./hi/placesBlood";
import { ml } from "./ml/placesBlood";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const placesBlood: FeatureCatalog<K> = { en, ml, hi };
