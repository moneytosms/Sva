import type { FeatureCatalog } from "../../types";
import type { K } from "../en/guidesAsk";

export const ml: FeatureCatalog<K>["ml"] = {
  "guidesAsk.processing": { text: "Sva സെർവറിലെ പരിശോധിച്ച വഴികാട്ടികളിൽ നിന്നുള്ള ഉത്തരം.", reviewed: false },
  "guidesAsk.verified": { text: "അവസാനം പരിശോധിച്ചത് {date}", reviewed: false },
  "guidesAsk.sources": { text: "ഉറവിടങ്ങൾ", reviewed: false },
  "guidesAsk.refusal": { text: "പരിശോധിച്ച വഴികാട്ടികളിൽ ഈ വിവരം ലഭ്യമല്ല.", reviewed: false },
  "guidesAsk.unavailable": { text: "ഇപ്പോൾ വഴികാട്ടികൾ പരിശോധിക്കാനായില്ല. അൽപ്പസമയത്തിന് ശേഷം വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
};
