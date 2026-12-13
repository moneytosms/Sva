import type { FeatureCatalog } from "../types";
import { en, type K } from "./en/agentExtra";
import { hi } from "./hi/agentExtra";
import { ml } from "./ml/agentExtra";
export const agentExtra: FeatureCatalog<K> = { en, hi, ml };
