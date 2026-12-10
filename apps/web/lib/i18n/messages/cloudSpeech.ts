import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/cloudSpeech";
import { hi } from "./hi/cloudSpeech";
import { ml } from "./ml/cloudSpeech";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const cloudSpeech: FeatureCatalog<K> = { en, ml, hi };
