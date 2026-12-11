import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/donor";
import { hi } from "./hi/donor";
import { ml } from "./ml/donor";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const donor: FeatureCatalog<K> = { en, ml, hi };
