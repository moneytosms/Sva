import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuAnswer";
import { hi } from "./hi/ayuAnswer";
import { ml } from "./ml/ayuAnswer";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuAnswer: FeatureCatalog<K> = { en, ml, hi };
