import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/sos";
import { hi } from "./hi/sos";
import { ml } from "./ml/sos";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const sos: FeatureCatalog<K> = { en, ml, hi };
