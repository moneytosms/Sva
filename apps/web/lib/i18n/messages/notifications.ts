import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/notifications";
import { hi } from "./hi/notifications";
import { ml } from "./ml/notifications";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const notifications: FeatureCatalog<K> = { en, ml, hi };
