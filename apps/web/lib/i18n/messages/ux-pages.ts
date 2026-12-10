import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ux-pages";
import { hi } from "./hi/ux-pages";
import { ml } from "./ml/ux-pages";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const uxPages: FeatureCatalog<K> = { en, ml, hi };
