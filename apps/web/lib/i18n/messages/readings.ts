import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/readings";
import { hi } from "./hi/readings";
import { ml } from "./ml/readings";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const readings: FeatureCatalog<K> = { en, ml, hi };
