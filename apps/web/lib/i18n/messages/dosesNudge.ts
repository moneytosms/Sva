import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/dosesNudge";
import { hi } from "./hi/dosesNudge";
import { ml } from "./ml/dosesNudge";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const dosesNudge: FeatureCatalog<K> = { en, ml, hi };
