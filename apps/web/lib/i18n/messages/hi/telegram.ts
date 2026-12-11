import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/telegram";

// Machine drafts; reviewed stays false until native review.
const m: Record<K, string> = {
  "telegram.heading": "टेलीग्राम",
  "telegram.signedOut": "टेलीग्राम जोड़ने के लिए साइन इन करें.",
  "telegram.loading": "टेलीग्राम जाँचा जा रहा है...",
  "telegram.notConfigured": "इस सर्वर पर टेलीग्राम अभी सेट नहीं है.",
  "telegram.explain": "टेलीग्राम चैट एंड-टू-एंड एन्क्रिप्टेड नहीं हैं. Sva सिर्फ छोटे अपडेट भेजता है, जैसे रिमाइंडर या SOS अलर्ट, आपके पूरे रिकॉर्ड कभी नहीं.",
  "telegram.connect": "टेलीग्राम जोड़ें",
  "telegram.preparing": "लिंक बनाया जा रहा है...",
  "telegram.open": "टेलीग्राम खोलें",
  "telegram.waiting": "टेलीग्राम में Start दबाएँ, फिर फिर से जाँचें चुनें.",
  "telegram.check": "फिर से जाँचें",
  "telegram.expired": "वह लिंक खत्म हो गया. नया बनाएँ.",
  "telegram.linked": "टेलीग्राम जुड़ा हुआ है.",
  "telegram.linkedOn": "{date} को जोड़ा गया.",
  "telegram.disconnect": "टेलीग्राम हटाएँ",
  "telegram.disconnecting": "हटाया जा रहा है...",
  "telegram.disconnected": "टेलीग्राम हटा दिया गया.",
  "telegram.failed": "यह नहीं हुआ. फिर से कोशिश करें.",
};

export const hi: FeatureCatalog<K>["hi"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
