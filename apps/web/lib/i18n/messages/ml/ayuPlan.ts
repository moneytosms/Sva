import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuPlan";

export const ml: FeatureCatalog<K>["ml"] = {
  "ayuPlan.title": { text: "നിങ്ങളുടെ സജീവ പരിചരണ പദ്ധതി", reviewed: false },
  "ayuPlan.empty": { text: "സജീവ നിർദ്ദേശങ്ങളില്ല. സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ ഇവിടെ കാണാം.", reviewed: false },
  "ayuPlan.verified": { text: "{date} ന് സ്ഥിരീകരിച്ചു", reviewed: false },
  "ayuPlan.source": { text: "{date} ലെ പരിശോധനയിൽ നിന്ന്", reviewed: false },
  "ayuPlan.unknown": { text: "പരിശോധന തീയതി രേഖപ്പെടുത്തിയിട്ടില്ല", reviewed: false },
  "ayuPlan.error": { text: "പദ്ധതി വായിക്കാനായില്ല.", reviewed: false },
};
