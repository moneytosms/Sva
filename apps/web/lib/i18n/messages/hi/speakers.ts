import type { FeatureCatalog } from "../../types";
import type { K } from "../en/speakers";

export const hi: FeatureCatalog<K>["hi"] = {
  "speakers.open": { text: "देखें किसने क्या कहा और निजी बातें छिपाएँ", reviewed: false },
  "speakers.title": { text: "कौन बोल रहा था?", reviewed: false },
  "speakers.intro": { text: "हर आवाज़ के लिए व्यक्ति चुनें। बाद में कोई भी पंक्ति बदल सकते हैं।", reviewed: false },
  "speakers.voice": { text: "आवाज़ {n}", reviewed: false },
  "speakers.line": { text: "पंक्ति {n}", reviewed: false },
  "speakers.play": { text: "यह हिस्सा सुनें", reviewed: false },
  "speakers.role.doctor": { text: "डॉक्टर", reviewed: false },
  "speakers.role.me": { text: "मैं", reviewed: false },
  "speakers.role.caregiver": { text: "देखभाल करने वाले", reviewed: false },
  "speakers.role.other": { text: "कोई और", reviewed: false },
  "speakers.privacy.title": { text: "निजी बातें छिपाएँ", reviewed: false },
  "speakers.privacy.intro": { text: "अंकों में लिखे फ़ोन, पहचान, कार्ड और खाता नंबर पहले से छिपे हैं। किसी शब्द को छिपाने के लिए उसे छुएँ। पूरी पंक्ति छिपाने के लिए उसे दबाकर रखें।", reviewed: false },
  "speakers.offTopic": { text: "यह पंक्ति शायद मुलाक़ात के बारे में नहीं है। रखें या हटाएँ।", reviewed: false },
  "speakers.removed": { text: "यह पंक्ति हटा दी जाएगी।", reviewed: false },
  "speakers.remove": { text: "पंक्ति {n} हटाएँ", reviewed: false },
  "speakers.hideLine": { text: "पंक्ति {n} छिपाएँ", reviewed: false },
  "speakers.keep": { text: "पंक्ति {n} रखें", reviewed: false },
  "speakers.undo": { text: "पंक्ति {n} वापस लाएँ", reviewed: false },
  "speakers.continue": { text: "ये सही हैं, आगे बढ़ें", reviewed: false },
  "speakers.later": { text: "अभी नहीं", reviewed: false },
  "speakers.failed": { text: "सहेज नहीं सके। फिर कोशिश करें।", reviewed: false },
  "speakers.empty": { text: "कम से कम एक पंक्ति रखें।", reviewed: false },
};
