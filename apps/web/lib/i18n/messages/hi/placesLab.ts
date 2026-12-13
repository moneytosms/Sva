import type { FeatureCatalog } from "../../types";
import type { K } from "../en/placesLab";

export const hi: FeatureCatalog<K>["hi"] = {
  "placesLab.title": { text: "डायग्नोस्टिक लैब", reviewed: false },
  "placesLab.external": { text: "आधिकारिक वेबसाइट खुलेगी", reviewed: false },
  "placesLab.search": { text: "NABL मान्यता प्राप्त लैब खोजें (आधिकारिक)", reviewed: false },
  "placesLab.unknown": { text: "Sva ने मान्यता नहीं जाँची है। NABL वेबसाइट पर जाँचें।", reviewed: false },
  "placesLab.expired": { text: "पिछली जाँच के अनुसार NABL प्रमाणपत्र {certificate} की वैधता {date} को समाप्त हुई। NABL वेबसाइट देखें।", reviewed: false },
  "placesLab.valid": { text: "NABL प्रमाणपत्र {certificate}, {date} तक मान्य।", reviewed: false },
  "placesLab.scope": { text: "NABL वेबसाइट पर देखें कि आपकी जाँच मान्यता के दायरे में है या नहीं।", reviewed: false },
  "placesLab.call": { text: "पहले फ़ोन करके पुष्टि करें कि आपकी ज़रूरत की जाँच वहाँ होती है।", reviewed: false },
};
