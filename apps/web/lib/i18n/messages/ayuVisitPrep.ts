import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuVisitPrep";
import { hi } from "./hi/ayuVisitPrep";
import { ml } from "./ml/ayuVisitPrep";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuVisitPrep: FeatureCatalog<K> = { en, ml, hi };
