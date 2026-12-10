import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/visit";
import { hi } from "./hi/visit";
import { ml } from "./ml/visit";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const visit: FeatureCatalog<K> = { en, ml, hi };
