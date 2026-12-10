import type { FeatureCatalog } from "../../types";
import type { K } from "../en/onboarding";

// Machine drafts; reviewed stays false until native review.
export const hi: FeatureCatalog<K>["hi"] = {
  "onboarding.progress": { text: "चरण {at} / {of}", reviewed: false },
  "onboarding.layer": { text: "Sva में आपका स्वागत है", reviewed: false },
  "onboarding.back": { text: "वापस", reviewed: false },
  "onboarding.next": { text: "आगे", reviewed: false },
  "onboarding.start": { text: "शुरू करें", reviewed: false },
  "onboarding.skip": { text: "छोड़ें", reviewed: false },
  "onboarding.skipDemo": { text: "छोड़ें, डेमो देखें", reviewed: false },
  "onboarding.welcome.play": { text: "आयु को सुनें", reviewed: false },
  "onboarding.welcome.stop": { text: "रोकें", reviewed: false },
  "onboarding.language.q": { text: "अपनी भाषा चुनें", reviewed: false },
  "onboarding.who.q": { text: "यह किसके लिए है?", reviewed: false },
  "onboarding.who.self": { text: "मेरे लिए", reviewed: false },
  "onboarding.who.parent": { text: "मेरे माता-पिता के लिए", reviewed: false },
  "onboarding.who.other": { text: "किसी और के लिए", reviewed: false },
  "onboarding.who.name": { text: "नाम", reviewed: false },
  "onboarding.mic.q": { text: "आयु से बात करें", reviewed: false },
  "onboarding.mic.privacy": { text: "बोलें दबाने तक कुछ भी रिकॉर्ड नहीं होता। Sva सर्वर पर प्रोसेस होता है। टेक्स्ट बनने के बाद ऑडियो हटा दिया जाता है।", reviewed: false },
  "onboarding.mic.allow": { text: "माइक्रोफ़ोन की अनुमति दें", reviewed: false },
  "onboarding.mic.allowed": { text: "माइक्रोफ़ोन तैयार है", reviewed: false },
  "onboarding.mic.blocked": { text: "माइक्रोफ़ोन बंद है। आप टाइप कर सकते हैं।", reviewed: false },
  "onboarding.mic.skip": { text: "मैं टाइप करूँगा", reviewed: false },
  "onboarding.try.q": { text: "आयु से पूछकर देखें", reviewed: false },
  "onboarding.try.thinking": { text: "आयु सोच रही है...", reviewed: false },
  "onboarding.try.failed": { text: "आयु अभी जवाब नहीं दे सकी। आप बाद में पूछ सकते हैं।", reviewed: false },
  "onboarding.try.go": { text: "आज पर जाएँ", reviewed: false },
  "onboarding.replay": { text: "स्वागत गाइड फिर से दिखाएँ", reviewed: false },
};
