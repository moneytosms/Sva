import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/schemes";
import { ml } from "./ml/schemes";
import { hi } from "./hi/schemes";

export const schemes: FeatureCatalog<K> = { en, ml, hi };
