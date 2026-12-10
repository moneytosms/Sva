import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/account";
import { hi } from "./hi/account";
import { ml } from "./ml/account";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const account: FeatureCatalog<K> = { en, ml, hi };
