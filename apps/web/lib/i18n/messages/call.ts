import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/call";
import { hi } from "./hi/call";
import { ml } from "./ml/call";

export const call: FeatureCatalog<K> = { en, hi, ml };
