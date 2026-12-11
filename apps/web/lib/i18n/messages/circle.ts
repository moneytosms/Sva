import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/circle";
import { hi } from "./hi/circle";
import { ml } from "./ml/circle";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const circle: FeatureCatalog<K> = { en, ml, hi };
