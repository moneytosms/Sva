import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/voice";
import { hi } from "./hi/voice";
import { ml } from "./ml/voice";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const voice: FeatureCatalog<K> = { en, ml, hi };
