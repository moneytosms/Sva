import type { FeatureCatalog } from "../../types";
import type { K } from "../en/checklists";

export const hi: FeatureCatalog<K>["hi"] = {
  "checklists.title": { text: 'अस्पताल और क्लेम की सूचियाँ', reviewed: false },
  "checklists.choose": { text: 'सूची चुनें', reviewed: false },
  "checklists.verified": { text: 'अंतिम जाँच: {date} · संस्करण {version}', reviewed: false },
  "checklists.ready": { text: 'इस यात्रा के लिए तैयार', reviewed: false },
  "checklists.wallet": { text: 'वॉलेट में ({count})', reviewed: false },
  "checklists.add": { text: 'वॉलेट में जोड़ें', reviewed: false },
  "checklists.sources": { text: 'स्रोत', reviewed: false },
  "checklists.loading": { text: 'वॉलेट जाँचा जा रहा है', reviewed: false },
  "checklists.error": { text: 'वॉलेट पढ़ा नहीं जा सका। फिर कोशिश करें।', reviewed: false },
  "checklists.retry": { text: 'फिर कोशिश करें', reviewed: false },
};
