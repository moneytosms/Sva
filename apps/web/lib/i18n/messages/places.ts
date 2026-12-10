import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/places";
import { hi } from "./hi/places";
import { ml } from "./ml/places";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const places: FeatureCatalog<K> = { en, ml, hi };
