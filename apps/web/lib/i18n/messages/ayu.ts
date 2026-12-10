import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayu";
import { hi } from "./hi/ayu";
import { ml } from "./ml/ayu";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayu: FeatureCatalog<K> = { en, ml, hi };
