import type { FeatureCatalog } from "../../types";
import type { K } from "../en/onboarding";

// Reviewed by a fluent reader (docs/i18n-review.md), except entries marked reviewed: false (machine drafts).
export const hi: FeatureCatalog<K>["hi"] = {
  "onboarding.progress": { text: "चरण {at} / {of}", reviewed: true },
  "onboarding.layer": { text: "Sva में आपका स्वागत है", reviewed: true },
  "onboarding.back": { text: "वापस", reviewed: true },
  "onboarding.next": { text: "आगे", reviewed: true },
  "onboarding.start": { text: "शुरू करें", reviewed: true },
  "onboarding.skip": { text: "छोड़ें", reviewed: true },
  "onboarding.skipDemo": { text: "छोड़ें, डेमो देखें", reviewed: true },
  "onboarding.welcome.play": { text: "आयु को सुनें", reviewed: true },
  "onboarding.welcome.stop": { text: "रोकें", reviewed: true },
  "onboarding.welcome.note": { text: "Sva डॉक्टर नहीं है और कोई चिकित्सा सलाह नहीं देता। सैंपल के लोग काल्पनिक हैं।", reviewed: false },
  "onboarding.start.q": { text: "आप कैसे शुरू करना चाहेंगे?", reviewed: false },
  "onboarding.start.demo": { text: "सैंपल डेटा के साथ देखें", reviewed: false },
  "onboarding.start.demoBusy": { text: "सैंपल खुल रहा है...", reviewed: false },
  "onboarding.start.demoHint": { text: "Meera खुलती है, एक काल्पनिक व्यक्ति जिसकी दवाइयाँ, रीडिंग और डॉक्टर की एक विज़िट पहले से जुड़ी हैं। सैंपल बाद में सेटिंग्स से हटा सकते हैं।", reviewed: false },
  "onboarding.start.own": { text: "या इसे अपने लिए सेट करें", reviewed: false },
  "onboarding.start.ownGo": { text: "मेरे नाम से आगे बढ़ें", reviewed: false },
  "onboarding.start.ready": { text: "सब तैयार है।", reviewed: false },
  "onboarding.language.q": { text: "अपनी भाषा चुनें", reviewed: true },
  "onboarding.name.q": { text: "आयु आपको क्या कहकर बुलाए?", reviewed: true },
  "onboarding.who.name": { text: "नाम", reviewed: true },
  "onboarding.mic.q": { text: "आयु से बात करें", reviewed: true },
  "onboarding.mic.privacy": { text: "बोलें दबाने तक कुछ भी रिकॉर्ड नहीं होता। Sva सर्वर पर प्रोसेस होता है। टेक्स्ट बनने के बाद ऑडियो हटा दिया जाता है।", reviewed: true },
  "onboarding.mic.allow": { text: "माइक्रोफ़ोन की अनुमति दें", reviewed: true },
  "onboarding.mic.allowed": { text: "माइक्रोफ़ोन तैयार है", reviewed: true },
  "onboarding.mic.blocked": { text: "माइक्रोफ़ोन बंद है। आप टाइप कर सकते हैं।", reviewed: true },
  "onboarding.mic.skip": { text: "मैं टाइप करूँगा", reviewed: true },
  "onboarding.done": { text: "आज पर जाएँ", reviewed: true },
  "onboarding.replay": { text: "स्वागत गाइड फिर से दिखाएँ", reviewed: true },
};
