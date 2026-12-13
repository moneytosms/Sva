import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/speakers";
import { hi } from "./hi/speakers";
import { ml } from "./ml/speakers";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const speakers: FeatureCatalog<K> = { en, ml, hi };
