import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/reminders";
import { hi } from "./hi/reminders";
import { ml } from "./ml/reminders";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const reminders: FeatureCatalog<K> = { en, ml, hi };
