import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/consultation-flow";
import { hi } from "./hi/consultation-flow";
import { ml } from "./ml/consultation-flow";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const consultationFlow: FeatureCatalog<K> = { en, ml, hi };
