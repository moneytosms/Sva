import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/onboarding";
import { hi } from "./hi/onboarding";
import { ml } from "./ml/onboarding";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const onboarding: FeatureCatalog<K> = { en, ml, hi };
