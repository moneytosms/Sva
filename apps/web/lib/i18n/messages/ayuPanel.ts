import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuPanel";
import { hi } from "./hi/ayuPanel";
import { ml } from "./ml/ayuPanel";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuPanel: FeatureCatalog<K> = { en, ml, hi };
