import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/guidesAsk";
import { ml } from "./ml/guidesAsk";
import { hi } from "./hi/guidesAsk";

export const guidesAsk: FeatureCatalog<K> = { en, ml, hi };
