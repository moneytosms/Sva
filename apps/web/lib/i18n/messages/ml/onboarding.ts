import type { FeatureCatalog } from "../../types";
import type { K } from "../en/onboarding";

// Machine drafts; reviewed stays false until native review.
export const ml: FeatureCatalog<K>["ml"] = {
  "onboarding.progress": { text: "ഘട്ടം {at} / {of}", reviewed: false },
  "onboarding.layer": { text: "Sva-യിലേക്ക് സ്വാഗതം", reviewed: false },
  "onboarding.back": { text: "പിന്നോട്ട്", reviewed: false },
  "onboarding.next": { text: "അടുത്തത്", reviewed: false },
  "onboarding.start": { text: "തുടങ്ങാം", reviewed: false },
  "onboarding.skip": { text: "ഒഴിവാക്കുക", reviewed: false },
  "onboarding.skipDemo": { text: "ഒഴിവാക്കി ഡെമോ നോക്കുക", reviewed: false },
  "onboarding.welcome.play": { text: "ആയുവിനെ കേൾക്കുക", reviewed: false },
  "onboarding.welcome.stop": { text: "നിർത്തുക", reviewed: false },
  "onboarding.language.q": { text: "നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക", reviewed: false },
  "onboarding.who.q": { text: "ഇത് ആർക്കുവേണ്ടിയാണ്?", reviewed: false },
  "onboarding.who.self": { text: "എനിക്ക്", reviewed: false },
  "onboarding.who.parent": { text: "എന്റെ മാതാപിതാക്കൾക്ക്", reviewed: false },
  "onboarding.who.other": { text: "മറ്റൊരാൾക്ക്", reviewed: false },
  "onboarding.who.name": { text: "പേര്", reviewed: false },
  "onboarding.mic.q": { text: "ആയുവിനോട് സംസാരിക്കാം", reviewed: false },
  "onboarding.mic.privacy": { text: "സംസാരിക്കുക അമർത്തുംവരെ റെക്കോർഡിങ് ഇല്ല. Sva സെർവറിൽ പ്രോസസ്സ് ചെയ്യുന്നു. ടെക്സ്റ്റ് ആക്കിയ ശേഷം ഓഡിയോ ഇല്ലാതാക്കും.", reviewed: false },
  "onboarding.mic.allow": { text: "മൈക്രോഫോൺ അനുവദിക്കുക", reviewed: false },
  "onboarding.mic.allowed": { text: "മൈക്രോഫോൺ തയ്യാറാണ്", reviewed: false },
  "onboarding.mic.blocked": { text: "മൈക്രോഫോൺ ഓഫാണ്. പകരം ടൈപ്പ് ചെയ്യാം.", reviewed: false },
  "onboarding.mic.skip": { text: "ഞാൻ ടൈപ്പ് ചെയ്യാം", reviewed: false },
  "onboarding.try.q": { text: "ആയുവിനോട് ചോദിച്ചു നോക്കൂ", reviewed: false },
  "onboarding.try.thinking": { text: "ആയു ആലോചിക്കുന്നു...", reviewed: false },
  "onboarding.try.failed": { text: "ആയുവിന് ഇപ്പോൾ ഉത്തരം നൽകാൻ കഴിഞ്ഞില്ല. പിന്നീട് ചോദിക്കാം.", reviewed: false },
  "onboarding.try.go": { text: "ഇന്നത്തേതിലേക്ക് പോകുക", reviewed: false },
  "onboarding.replay": { text: "സ്വാഗത ഗൈഡ് വീണ്ടും കാണിക്കുക", reviewed: false },
};
