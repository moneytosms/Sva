import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/placesLive";
import { hi } from "./hi/placesLive";
import { ml } from "./ml/placesLive";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const placesLive: FeatureCatalog<K> = { en, ml, hi };
