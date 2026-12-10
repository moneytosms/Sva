import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/docProposals";
import { hi } from "./hi/docProposals";
import { ml } from "./ml/docProposals";

// Strings live in en/, ml/ and hi/ so the app bundles English only and loads ml or hi on demand (ADR 0012).
export const docProposals: FeatureCatalog<K> = { en, ml, hi };
