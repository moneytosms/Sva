import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/bloodCompose";
import { hi } from "./hi/bloodCompose";
import { ml } from "./ml/bloodCompose";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const bloodCompose: FeatureCatalog<K> = { en, ml, hi };
