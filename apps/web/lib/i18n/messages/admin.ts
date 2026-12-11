import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/admin";
import { hi } from "./hi/admin";
import { ml } from "./ml/admin";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const admin: FeatureCatalog<K> = { en, ml, hi };
