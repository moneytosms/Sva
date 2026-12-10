import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ocr";

export const hi: FeatureCatalog<K>["hi"] = {
  "ocr.lines": { text: "पढ़ी गई पंक्तियाँ", reviewed: false },
  "ocr.title": { text: "इस दस्तावेज़ का पाठ", reviewed: false },
  "ocr.deviceDescription": { text: "इसी डिवाइस पर पढ़ें। फ़ोटो आपके फ़ोन से बाहर नहीं भेजी जाएगी।", reviewed: false },
  "ocr.device": { text: "इसी डिवाइस पर", reviewed: false },
  "ocr.external": { text: "बाहरी सेवा ने पढ़ा", reviewed: false },
  "ocr.language": { text: "फ़ोटो में लिखी भाषा", reviewed: false },
  "ocr.language.en": { text: "अंग्रेज़ी", reviewed: false },
  "ocr.language.ml": { text: "मलयालम और अंग्रेज़ी", reviewed: false },
  "ocr.language.hi": { text: "हिंदी और अंग्रेज़ी", reviewed: false },
  "ocr.read": { text: "इस फ़ोटो से पाठ पढ़ें", reviewed: false },
  "ocr.again": { text: "फिर पढ़ें", reviewed: false },
  "ocr.cancel": { text: "रद्द करें", reviewed: false },
  "ocr.reading": { text: "फ़ोटो पढ़ी जा रही है…", reviewed: false },
  "ocr.saving": { text: "सहेजा गया पाठ बदला जा रहा है…", reviewed: false },
  "ocr.remove": { text: "पाठ हटाएँ", reviewed: false },
  "ocr.photoOnly": { text: "इस संस्करण में सिर्फ़ फ़ोटो से पाठ पढ़ सकते हैं।", reviewed: false },
  "ocr.warning": { text: "इस पाठ में गलतियाँ हो सकती हैं, खासकर हाथ की लिखावट में। फ़ोटो से मिलाकर देखें। इस पाठ से कोई दवा या खुराक सहेजी नहीं जाती।", reviewed: false },
  "ocr.empty": { text: "कोई पाठ नहीं मिला। अधिक साफ़ फ़ोटो इस्तेमाल करें।", reviewed: false },
  "ocr.limit": { text: "इस फ़ोटो में बहुत ज़्यादा पंक्तियाँ हैं। किसी छोटे हिस्से की फ़ोटो इस्तेमाल करें।", reviewed: false },
  "ocr.skipped": { text: "कुछ पंक्तियाँ सहेजने के लिए बहुत लंबी थीं ({count})। पूरा पाठ फ़ोटो में देखें।", reviewed: false },
  "ocr.loadError": { text: "सहेजा गया पाठ नहीं खुला। दस्तावेज़ बंद करके फिर कोशिश करें।", reviewed: false },
  "ocr.readError": { text: "यह फ़ोटो पढ़ी नहीं जा सकी। फिर कोशिश करें या अधिक साफ़ फ़ोटो इस्तेमाल करें।", reviewed: false },
  "ocr.removeError": { text: "पाठ हटाया नहीं जा सका। फिर कोशिश करें।", reviewed: false },
};
