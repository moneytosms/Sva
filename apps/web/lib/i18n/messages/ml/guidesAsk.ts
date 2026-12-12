import type { FeatureCatalog } from "../../types";
import type { K } from "../en/guidesAsk";

export const ml: FeatureCatalog<K>["ml"] = {
  "guidesAsk.processing": { text: "Sva സെർവറിലെ പരിശോധിച്ച വഴികാട്ടികളിൽ നിന്നുള്ള ഉത്തരം.", reviewed: true },
  "guidesAsk.verified": { text: "അവസാനം പരിശോധിച്ചത് {date}", reviewed: true },
  "guidesAsk.sources": { text: "ഉറവിടങ്ങൾ", reviewed: true },
  "guidesAsk.refusal": { text: "പരിശോധിച്ച വഴികാട്ടികളിൽ ഈ വിവരം ലഭ്യമല്ല.", reviewed: true },
  "guidesAsk.unavailable": { text: "ഇപ്പോൾ വഴികാട്ടികൾ പരിശോധിക്കാനായില്ല. അൽപ്പസമയത്തിന് ശേഷം വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
};
