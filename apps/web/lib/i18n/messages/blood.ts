import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/blood";
import { hi } from "./hi/blood";
import { ml } from "./ml/blood";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const blood: FeatureCatalog<K> = { en, ml, hi };
