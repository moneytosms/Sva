import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/placesLab";
import { hi } from "./hi/placesLab";
import { ml } from "./ml/placesLab";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const placesLab: FeatureCatalog<K> = { en, ml, hi };
