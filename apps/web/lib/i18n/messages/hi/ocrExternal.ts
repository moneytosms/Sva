import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ocrExternal";

export const hi: FeatureCatalog<K>["hi"] = {
  "ocrExternal.try": { text: "Azure से पढ़ें (बाहरी सेवा)", reviewed: true },
  "ocrExternal.title": { text: "Microsoft Azure से पढ़ें", reviewed: true },
  "ocrExternal.disclosure": { text: "फ़ोटो बाहरी प्रक्रिया के लिए Microsoft Azure को भेजी जाएगी। Sva अपने सर्वर पर इसकी प्रति नहीं रखता।", reviewed: true },
  "ocrExternal.limits": { text: "अधिकतम फ़ाइल आकार: {size} MB। अधिकतम {pages} पृष्ठ पढ़े जा सकते हैं।", reviewed: true },
  "ocrExternal.consent": { text: "मैं इस बार पढ़ने के लिए फ़ोटो Microsoft Azure को भेजने की सहमति देता या देती हूँ।", reviewed: true },
  "ocrExternal.send": { text: "भेजें और पाठ पढ़ें", reviewed: true },
  "ocrExternal.cancel": { text: "रद्द करें", reviewed: true },
  "ocrExternal.reading": { text: "फ़ोटो भेजकर पढ़ी जा रही है…", reviewed: true },
  "ocrExternal.limit": { text: "मासिक पढ़ने की सीमा पूरी हो गई है। बाद में फिर कोशिश करें।", reviewed: true },
  "ocrExternal.size": { text: "फ़ाइल बहुत बड़ी है। छोटी फ़ाइल इस्तेमाल करें।", reviewed: true },
  "ocrExternal.unavailable": { text: "बाहरी पढ़ने की सेवा अभी उपलब्ध नहीं है। बाद में कोशिश करें।", reviewed: true },
  "ocrExternal.error": { text: "फ़ोटो नहीं पढ़ी जा सकी। फिर कोशिश करें।", reviewed: true },
  "ocrExternal.provider": { text: "बाहरी सेवा: Microsoft Azure", reviewed: true },
  "ocrExternal.pagesTruncated": { text: "केवल कुछ पृष्ठ पढ़े गए। पूरा दस्तावेज़ जाँचें।", reviewed: true },
  "ocrExternal.linesTruncated": { text: "केवल कुछ पंक्तियाँ पढ़ी गईं। पूरा दस्तावेज़ जाँचें।", reviewed: true },
};
