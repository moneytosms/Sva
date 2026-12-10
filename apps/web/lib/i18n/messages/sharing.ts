import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/sharing";
import { hi } from "./hi/sharing";
import { ml } from "./ml/sharing";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const sharing: FeatureCatalog<K> = { en, ml, hi };
