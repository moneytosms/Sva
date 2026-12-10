import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ocr";
import { hi } from "./hi/ocr";
import { ml } from "./ml/ocr";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ocr: FeatureCatalog<K> = { en, ml, hi };
