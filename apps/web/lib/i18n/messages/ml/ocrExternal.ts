import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ocrExternal";

export const ml: FeatureCatalog<K>["ml"] = {
  "ocrExternal.try": { text: "Azure ഉപയോഗിച്ച് വായിക്കുക (പുറത്തുള്ള സേവനം)", reviewed: true },
  "ocrExternal.title": { text: "Microsoft Azure ഉപയോഗിച്ച് വായിക്കുക", reviewed: true },
  "ocrExternal.disclosure": { text: "ഫോട്ടോ പുറത്തുള്ള സേവനമായ Microsoft Azure-ലേക്ക് അയയ്ക്കും. Sva സെർവറിൽ പകർപ്പ് സൂക്ഷിക്കില്ല.", reviewed: true },
  "ocrExternal.limits": { text: "പരമാവധി ഫയൽ വലുപ്പം: {size} MB. {pages} പേജുകൾ വരെ വായിക്കാം.", reviewed: true },
  "ocrExternal.consent": { text: "ഈ തവണ വായിക്കാൻ ഫോട്ടോ Microsoft Azure-ലേക്ക് അയയ്ക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.", reviewed: true },
  "ocrExternal.send": { text: "അയച്ച് എഴുത്ത് വായിക്കുക", reviewed: true },
  "ocrExternal.cancel": { text: "റദ്ദാക്കുക", reviewed: true },
  "ocrExternal.reading": { text: "ഫോട്ടോ അയച്ച് വായിക്കുന്നു…", reviewed: true },
  "ocrExternal.limit": { text: "ഈ മാസത്തെ വായനാ പരിധി കഴിഞ്ഞു. പിന്നീട് ശ്രമിക്കുക.", reviewed: true },
  "ocrExternal.size": { text: "ഫയൽ വളരെ വലുതാണ്. ചെറിയ ഫയൽ ഉപയോഗിക്കുക.", reviewed: true },
  "ocrExternal.unavailable": { text: "പുറത്തുള്ള വായനാ സേവനം ഇപ്പോൾ ലഭ്യമല്ല. പിന്നീട് ശ്രമിക്കുക.", reviewed: true },
  "ocrExternal.error": { text: "ഫോട്ടോ വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
  "ocrExternal.provider": { text: "പുറത്തുള്ള സേവനം: Microsoft Azure", reviewed: true },
  "ocrExternal.pagesTruncated": { text: "ചില പേജുകൾ മാത്രമേ വായിച്ചുള്ളൂ. മുഴുവൻ രേഖയും പരിശോധിക്കുക.", reviewed: true },
  "ocrExternal.linesTruncated": { text: "ചില വരികൾ മാത്രമേ വായിച്ചുള്ളൂ. മുഴുവൻ രേഖയും പരിശോധിക്കുക.", reviewed: true },
};
