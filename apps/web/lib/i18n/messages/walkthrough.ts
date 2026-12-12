import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/walkthrough";
import { hi } from "./hi/walkthrough";
import { ml } from "./ml/walkthrough";

export const walkthrough: FeatureCatalog<K> = { en, ml, hi };
