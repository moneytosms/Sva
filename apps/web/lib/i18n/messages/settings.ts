import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/settings";
import { hi } from "./hi/settings";
import { ml } from "./ml/settings";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const settings: FeatureCatalog<K> = { en, ml, hi };
