import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ocrExternal";

export const hi: FeatureCatalog<K>["hi"] = {
  "ocrExternal.try": { text: "Azure से पढ़ें (बाहरी सेवा)", reviewed: false },
  "ocrExternal.title": { text: "Microsoft Azure से पढ़ें", reviewed: false },
  "ocrExternal.disclosure": { text: "फ़ोटो बाहरी प्रक्रिया के लिए Microsoft Azure को भेजी जाएगी। Sva अपने सर्वर पर इसकी प्रति नहीं रखता।", reviewed: false },
  "ocrExternal.limits": { text: "अधिकतम फ़ाइल आकार: {size} MB। अधिकतम {pages} पृष्ठ पढ़े जा सकते हैं।", reviewed: false },
  "ocrExternal.consent": { text: "मैं इस बार पढ़ने के लिए फ़ोटो Microsoft Azure को भेजने की सहमति देता या देती हूँ।", reviewed: false },
  "ocrExternal.send": { text: "भेजें और पाठ पढ़ें", reviewed: false },
  "ocrExternal.cancel": { text: "रद्द करें", reviewed: false },
  "ocrExternal.reading": { text: "फ़ोटो भेजकर पढ़ी जा रही है…", reviewed: false },
  "ocrExternal.limit": { text: "मासिक पढ़ने की सीमा पूरी हो गई है। बाद में फिर कोशिश करें।", reviewed: false },
  "ocrExternal.size": { text: "फ़ाइल बहुत बड़ी है। छोटी फ़ाइल इस्तेमाल करें।", reviewed: false },
  "ocrExternal.unavailable": { text: "बाहरी पढ़ने की सेवा अभी उपलब्ध नहीं है। बाद में कोशिश करें।", reviewed: false },
  "ocrExternal.error": { text: "फ़ोटो नहीं पढ़ी जा सकी। फिर कोशिश करें।", reviewed: false },
  "ocrExternal.provider": { text: "बाहरी सेवा: Microsoft Azure", reviewed: false },
  "ocrExternal.pagesTruncated": { text: "केवल कुछ पृष्ठ पढ़े गए। पूरा दस्तावेज़ जाँचें।", reviewed: false },
  "ocrExternal.linesTruncated": { text: "केवल कुछ पंक्तियाँ पढ़ी गईं। पूरा दस्तावेज़ जाँचें।", reviewed: false },
};
