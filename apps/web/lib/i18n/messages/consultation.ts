import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/consultation";
import { hi } from "./hi/consultation";
import { ml } from "./ml/consultation";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const consultation: FeatureCatalog<K> = { en, ml, hi };
