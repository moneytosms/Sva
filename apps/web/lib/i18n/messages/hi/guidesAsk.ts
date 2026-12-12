import type { FeatureCatalog } from "../../types";
import type { K } from "../en/guidesAsk";

export const hi: FeatureCatalog<K>["hi"] = {
  "guidesAsk.processing": { text: "Sva सर्वर पर सत्यापित मार्गदर्शिकाओं से मिला जवाब।", reviewed: true },
  "guidesAsk.verified": { text: "पिछली जाँच {date}", reviewed: true },
  "guidesAsk.sources": { text: "स्रोत", reviewed: true },
  "guidesAsk.refusal": { text: "मेरी सत्यापित मार्गदर्शिकाओं में यह जानकारी उपलब्ध नहीं है।", reviewed: true },
  "guidesAsk.unavailable": { text: "अभी मार्गदर्शिकाएँ नहीं देख सकी। थोड़ी देर में फिर कोशिश करें।", reviewed: true },
};
