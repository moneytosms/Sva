import type { FeatureCatalog } from "../../types";
import type { K } from "../en/refills";

export const ml: FeatureCatalog<K>["ml"] = {
  "refills.heading": { text: "കൈവശമുള്ള ഗുളികകൾ", reviewed: true },
  "refills.empty": { text: "ഇതുവരെ മരുന്നുകളൊന്നുമില്ല.", reviewed: true },
  "refills.loadFailed": { text: "ഇത് തുറക്കാനായില്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
  "refills.notSet": { text: "നൽകിയിട്ടില്ല", reviewed: true },
  "refills.onHand": { text: "{count} ബാക്കി", reviewed: true },
  "refills.set": { text: "നൽകുക", reviewed: true },
  "refills.update": { text: "പുതുക്കുക", reviewed: true },
  "refills.clear": { text: "നീക്കുക", reviewed: true },
  "refills.save": { text: "സേവ് ചെയ്യുക", reviewed: true },
  "refills.cancel": { text: "റദ്ദാക്കുക", reviewed: true },
  "refills.inputLabel": { text: "{name} ഇപ്പോൾ എത്ര കൈവശമുണ്ട്?", reviewed: true },
  "refills.invalid": { text: "0 അല്ലെങ്കിൽ അതിൽ വലിയ സംഖ്യ നൽകുക.", reviewed: true },
  "refills.saveFailed": { text: "ഇത് സേവ് ചെയ്യാനായില്ല. മറ്റൊന്നും മാറിയിട്ടില്ല.", reviewed: true },
  "refills.nudgeTitle": { text: "കുറഞ്ഞു വരുന്നു", reviewed: true },
  "refills.daysLeft": { one: "നിലവിലെ ക്രമത്തിൽ ഏകദേശം {count} ദിവസം ബാക്കി.", other: "നിലവിലെ ക്രമത്തിൽ ഏകദേശം {count} ദിവസം ബാക്കി.", reviewed: true },
  "refills.askRefill": { text: "ഫാർമസിയോടോ ഡോക്ടറോടോ റീഫില്ലിനെക്കുറിച്ച് ചോദിക്കാൻ ഓർക്കുക.", reviewed: true },
};
