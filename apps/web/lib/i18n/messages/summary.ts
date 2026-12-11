import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/summary";
import { hi } from "./hi/summary";
import { ml } from "./ml/summary";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const summary: FeatureCatalog<K> = { en, ml, hi };
