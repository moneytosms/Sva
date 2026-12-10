import type { FeatureCatalog } from "../../types";
import type { K } from "../en/refills";

export const ml: FeatureCatalog<K>["ml"] = {
  "refills.heading": { text: "കൈവശമുള്ള ഗുളികകൾ", reviewed: false },
  "refills.empty": { text: "ഇതുവരെ മരുന്നുകളൊന്നുമില്ല.", reviewed: false },
  "refills.loadFailed": { text: "ഇത് തുറക്കാനായില്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "refills.notSet": { text: "നൽകിയിട്ടില്ല", reviewed: false },
  "refills.onHand": { text: "{count} ബാക്കി", reviewed: false },
  "refills.set": { text: "നൽകുക", reviewed: false },
  "refills.update": { text: "പുതുക്കുക", reviewed: false },
  "refills.clear": { text: "നീക്കുക", reviewed: false },
  "refills.save": { text: "സേവ് ചെയ്യുക", reviewed: false },
  "refills.cancel": { text: "റദ്ദാക്കുക", reviewed: false },
  "refills.inputLabel": { text: "{name} ഇപ്പോൾ എത്ര കൈവശമുണ്ട്?", reviewed: false },
  "refills.invalid": { text: "0 അല്ലെങ്കിൽ അതിൽ വലിയ സംഖ്യ നൽകുക.", reviewed: false },
  "refills.saveFailed": { text: "ഇത് സേവ് ചെയ്യാനായില്ല. മറ്റൊന്നും മാറിയിട്ടില്ല.", reviewed: false },
  "refills.nudgeTitle": { text: "കുറഞ്ഞു വരുന്നു", reviewed: false },
  "refills.daysLeft": { one: "നിലവിലെ ക്രമത്തിൽ ഏകദേശം {count} ദിവസം ബാക്കി.", other: "നിലവിലെ ക്രമത്തിൽ ഏകദേശം {count} ദിവസം ബാക്കി.", reviewed: false },
  "refills.askRefill": { text: "ഫാർമസിയോടോ ഡോക്ടറോടോ റീഫില്ലിനെക്കുറിച്ച് ചോദിക്കാൻ ഓർക്കുക.", reviewed: false },
};
