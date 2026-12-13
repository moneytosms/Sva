import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuSelfReport";

export const ml: FeatureCatalog<K>["ml"] = {
  "ayuSelfReport.title": { text: "നിങ്ങളുടെ വിവരം സ്ഥിരീകരിക്കുക", reviewed: false },
  "ayuSelfReport.none": { text: "പൊരുത്തമുള്ള ഡോസില്ല. രേഖപ്പെടുത്താൻ ഇന്ന് തുറക്കുക.", reviewed: false },
  "ayuSelfReport.which": { text: "ഏത് ഡോസ്?", reviewed: false },
  "ayuSelfReport.took": { text: "നിങ്ങൾ പറഞ്ഞത്: കഴിച്ചു", reviewed: false },
  "ayuSelfReport.skipped": { text: "നിങ്ങൾ പറഞ്ഞത്: ഒഴിവാക്കി", reviewed: false },
  "ayuSelfReport.label": { text: "സ്വയം രേഖപ്പെടുത്തിയത്", reviewed: false },
  "ayuSelfReport.already": { text: "മുമ്പ് രേഖപ്പെടുത്തിയത്: {status}.", reviewed: false },
  "ayuSelfReport.readError": { text: "ഡോസുകൾ വായിക്കാനായില്ല.", reviewed: false },
};
