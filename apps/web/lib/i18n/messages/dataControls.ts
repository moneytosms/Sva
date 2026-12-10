import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/dataControls";
import { hi } from "./hi/dataControls";
import { ml } from "./ml/dataControls";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const dataControls: FeatureCatalog<K> = { en, ml, hi };
