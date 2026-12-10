import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayu-help";
import { hi } from "./hi/ayu-help";
import { ml } from "./ml/ayu-help";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuHelp: FeatureCatalog<K> = { en, ml, hi };
