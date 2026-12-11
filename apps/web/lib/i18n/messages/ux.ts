import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ux";
import { hi } from "./hi/ux";
import { ml } from "./ml/ux";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ux: FeatureCatalog<K> = { en, ml, hi };
