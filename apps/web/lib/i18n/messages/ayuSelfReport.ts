import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/ayuSelfReport";
import { hi } from "./hi/ayuSelfReport";
import { ml } from "./ml/ayuSelfReport";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const ayuSelfReport: FeatureCatalog<K> = { en, ml, hi };
