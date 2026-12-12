import type { FeatureCatalog } from "../../types";
import type { K } from "../en/checklists";

export const hi: FeatureCatalog<K>["hi"] = {
  "checklists.title": { text: 'अस्पताल और क्लेम की सूचियाँ', reviewed: true },
  "checklists.choose": { text: 'सूची चुनें', reviewed: true },
  "checklists.verified": { text: 'अंतिम जाँच: {date} · संस्करण {version}', reviewed: true },
  "checklists.ready": { text: 'इस यात्रा के लिए तैयार', reviewed: true },
  "checklists.wallet": { text: 'वॉलेट में ({count})', reviewed: true },
  "checklists.add": { text: 'वॉलेट में जोड़ें', reviewed: true },
  "checklists.sources": { text: 'स्रोत', reviewed: true },
  "checklists.loading": { text: 'वॉलेट जाँचा जा रहा है', reviewed: true },
  "checklists.error": { text: 'वॉलेट पढ़ा नहीं जा सका। फिर कोशिश करें।', reviewed: true },
  "checklists.retry": { text: 'फिर कोशिश करें', reviewed: true },
};
