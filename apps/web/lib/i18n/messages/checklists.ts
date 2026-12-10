import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/checklists";
import { hi } from "./hi/checklists";
import { ml } from "./ml/checklists";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const checklists: FeatureCatalog<K> = { en, ml, hi };
