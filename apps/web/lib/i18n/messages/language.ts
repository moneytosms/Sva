import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/language";
import { hi } from "./hi/language";
import { ml } from "./ml/language";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const language: FeatureCatalog<K> = { en, ml, hi };
