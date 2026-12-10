import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ocrExternal";
import { hi } from "./hi/ocrExternal";
import { ml } from "./ml/ocrExternal";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ocrExternal: FeatureCatalog<K> = { en, ml, hi };
