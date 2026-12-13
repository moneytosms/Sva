import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/autofillReview";
import { hi } from "./hi/autofillReview";
import { ml } from "./ml/autofillReview";

export const autofillReview: FeatureCatalog<K> = { en, ml, hi };
