import type { FeatureCatalog } from "../../types";
import type { K } from "../en/language";

export const hi: FeatureCatalog<K>["hi"] = {
  "language.heading": { text: "भाषा", reviewed: true },
  "language.screen": { text: "स्क्रीन की भाषा", reviewed: true },
  "language.voice": { text: "Ayu की आवाज़ की भाषा", reviewed: true },
  "settings.title": { text: "सेटिंग्स", reviewed: true },
  "settings.danger.heading": { text: "हटाना और रीसेट", reviewed: true },
  "settings.link.about": { text: "Sva के बारे में", reviewed: true },
  "settings.early.heading": { text: "शुरुआती उपयोग", reviewed: true },
  "settings.early.body": { text: "चिकित्सा निर्णयों के लिए Sva पर भरोसा न करें।", reviewed: true },
};
