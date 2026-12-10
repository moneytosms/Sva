import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/refills";
import { hi } from "./hi/refills";
import { ml } from "./ml/refills";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const refills: FeatureCatalog<K> = { en, ml, hi };
