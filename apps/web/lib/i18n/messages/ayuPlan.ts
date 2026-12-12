import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuPlan";
import { hi } from "./hi/ayuPlan";
import { ml } from "./ml/ayuPlan";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuPlan: FeatureCatalog<K> = { en, ml, hi };
