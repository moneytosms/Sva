import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/showcase";
import { hi } from "./hi/showcase";
import { ml } from "./ml/showcase";

export const showcase: FeatureCatalog<K> = { en, ml, hi };
