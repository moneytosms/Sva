import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/civic";
import { ml } from "./ml/civic";
import { hi } from "./hi/civic";

export const civic: FeatureCatalog<K> = { en, ml, hi };
