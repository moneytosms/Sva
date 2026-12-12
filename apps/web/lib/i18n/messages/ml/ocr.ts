import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ocr";

export const ml: FeatureCatalog<K>["ml"] = {
  "ocr.lines": { text: "വായിച്ച വരികൾ", reviewed: true },
  "ocr.title": { text: "ഈ രേഖയിൽ നിന്നുള്ള എഴുത്ത്", reviewed: true },
  "ocr.deviceDescription": { text: "ഈ ഉപകരണത്തിൽ തന്നെ വായിക്കുക. ഫോട്ടോ നിങ്ങളുടെ ഫോണിന് പുറത്തേക്ക് അയക്കില്ല.", reviewed: true },
  "ocr.device": { text: "ഈ ഉപകരണത്തിൽ", reviewed: true },
  "ocr.external": { text: "പുറത്തുള്ള സേവനം വായിച്ചത്", reviewed: true },
  "ocr.language": { text: "ഫോട്ടോയിലെ ഭാഷ", reviewed: true },
  "ocr.language.en": { text: "ഇംഗ്ലീഷ്", reviewed: true },
  "ocr.language.ml": { text: "മലയാളവും ഇംഗ്ലീഷും", reviewed: true },
  "ocr.language.hi": { text: "ഹിന്ദിയും ഇംഗ്ലീഷും", reviewed: true },
  "ocr.read": { text: "ഈ ഫോട്ടോയിലെ എഴുത്ത് വായിക്കുക", reviewed: true },
  "ocr.again": { text: "വീണ്ടും വായിക്കുക", reviewed: true },
  "ocr.cancel": { text: "റദ്ദാക്കുക", reviewed: true },
  "ocr.reading": { text: "ഈ ഫോട്ടോ വായിക്കുന്നു…", reviewed: true },
  "ocr.saving": { text: "സൂക്ഷിച്ച എഴുത്ത് പുതുക്കുന്നു…", reviewed: true },
  "ocr.remove": { text: "എഴുത്ത് നീക്കുക", reviewed: true },
  "ocr.photoOnly": { text: "ഈ പതിപ്പിൽ ഫോട്ടോകളിലെ എഴുത്ത് മാത്രമേ വായിക്കാനാകൂ.", reviewed: true },
  "ocr.warning": { text: "ഈ എഴുത്തിൽ തെറ്റുകളുണ്ടാകാം, പ്രത്യേകിച്ച് കൈയെഴുത്തിൽ. ഫോട്ടോയുമായി ഒത്തുനോക്കുക. ഈ എഴുത്തിൽ നിന്ന് ഒന്നും മരുന്നായോ ഡോസായോ സൂക്ഷിക്കില്ല.", reviewed: true },
  "ocr.empty": { text: "എഴുത്തൊന്നും കണ്ടെത്തിയില്ല. കൂടുതൽ വ്യക്തമായ ഫോട്ടോ ഉപയോഗിക്കുക.", reviewed: true },
  "ocr.limit": { text: "ഈ ഫോട്ടോയിൽ വളരെയധികം വരികളുണ്ട്. ചെറിയൊരു ഭാഗത്തിന്റെ ഫോട്ടോ ഉപയോഗിക്കുക.", reviewed: true },
  "ocr.skipped": { text: "ചില വരികൾ സൂക്ഷിക്കാൻ കഴിയാത്തത്ര നീളമുള്ളതായിരുന്നു ({count}). മുഴുവൻ എഴുത്തിനായി ഫോട്ടോ നോക്കുക.", reviewed: true },
  "ocr.loadError": { text: "സൂക്ഷിച്ച എഴുത്ത് തുറക്കാനായില്ല. ഈ രേഖ അടച്ച് വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
  "ocr.readError": { text: "ഈ ഫോട്ടോ വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക അല്ലെങ്കിൽ കൂടുതൽ വ്യക്തമായ ഫോട്ടോ ഉപയോഗിക്കുക.", reviewed: true },
  "ocr.removeError": { text: "എഴുത്ത് നീക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
};
