import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/documents";
import { hi } from "./hi/documents";
import { ml } from "./ml/documents";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const documents: FeatureCatalog<K> = { en, ml, hi };
