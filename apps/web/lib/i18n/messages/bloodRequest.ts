import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/bloodRequest";
import { ml } from "./ml/bloodRequest";
import { hi } from "./hi/bloodRequest";

export const bloodRequest: FeatureCatalog<K> = { en, ml, hi };
