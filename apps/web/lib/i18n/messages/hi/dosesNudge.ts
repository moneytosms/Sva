import type { FeatureCatalog } from "../../types";
import type { K } from "../en/dosesNudge";

export const hi: FeatureCatalog<K>["hi"] = {
  "dosesNudge.title": { text: "दवा न दर्ज होने की याद दिलाने वाले संदेश", reviewed: false },
  "dosesNudge.intro": { text: "अलर्ट की अनुमति वाले देखभालकर्ताओं को म्यूट की गई दवाओं के लिए दवा न दर्ज होने के संदेश नहीं मिलेंगे।", reviewed: false },
  "dosesNudge.muteMeta": { text: "इस दवा के लिए दवा न दर्ज होने के संदेश म्यूट करें", reviewed: false },
  "dosesNudge.empty": { text: "अभी दिखाने के लिए कोई दवा नहीं है।", reviewed: false },
  "dosesNudge.signedOut": { text: "देखभालकर्ताओं को खुराक के संदेश भेजने के लिए साइन इन करें।", reviewed: false },
  "dosesNudge.loadFailed": { text: "याद दिलाने की सेटिंग लोड नहीं हो सकीं। बाद में फिर से कोशिश करें।", reviewed: false },
  "dosesNudge.saveFailed": { text: "यह बदलाव सहेजा नहीं जा सका। फिर से कोशिश करें।", reviewed: false },
};
