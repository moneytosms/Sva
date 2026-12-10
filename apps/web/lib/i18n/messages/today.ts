import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/today";
import { hi } from "./hi/today";
import { ml } from "./ml/today";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const today: FeatureCatalog<K> = { en, ml, hi };
