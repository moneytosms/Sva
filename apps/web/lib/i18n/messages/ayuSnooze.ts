import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuSnooze";
import { hi } from "./hi/ayuSnooze";
import { ml } from "./ml/ayuSnooze";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuSnooze: FeatureCatalog<K> = { en, ml, hi };
