import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/circleView";
import { hi } from "./hi/circleView";
import { ml } from "./ml/circleView";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const circleView: FeatureCatalog<K> = { en, ml, hi };
