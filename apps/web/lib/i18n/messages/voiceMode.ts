import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/voiceMode";
import { hi } from "./hi/voiceMode";
import { ml } from "./ml/voiceMode";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const voiceMode: FeatureCatalog<K> = { en, ml, hi };
