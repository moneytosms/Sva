import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuCircle";
import { hi } from "./hi/ayuCircle";
import { ml } from "./ml/ayuCircle";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuCircle: FeatureCatalog<K> = { en, ml, hi };
