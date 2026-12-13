import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/placesToilet";
import { hi } from "./hi/placesToilet";
import { ml } from "./ml/placesToilet";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const placesToilet: FeatureCatalog<K> = { en, ml, hi };
