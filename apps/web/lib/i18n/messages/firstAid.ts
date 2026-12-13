import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/firstAid";
import { hi } from "./hi/firstAid";
import { ml } from "./ml/firstAid";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const firstAid: FeatureCatalog<K> = { en, ml, hi };
