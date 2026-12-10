import type { FeatureCatalog } from "../../types";
import type { K } from "../en/adherence";

export const ml: FeatureCatalog<K>["ml"] = {
  "adherence.heading": { text: "കഴിഞ്ഞ 14 ദിവസം", reviewed: false },
  "adherence.taken": { text: "രേഖപ്പെടുത്തിയത്: കഴിച്ചു", reviewed: false },
  "adherence.skipped": { text: "രേഖപ്പെടുത്തിയത്: ഒഴിവാക്കി", reviewed: false },
  "adherence.notReported": { text: "രേഖപ്പെടുത്തിയിട്ടില്ല", reviewed: false },
  "adherence.notReportedYet": { text: "ഇതുവരെ രേഖപ്പെടുത്തിയിട്ടില്ല", reviewed: false },
  "adherence.cellLabel": { text: "{date}: {state}", reviewed: false },
  "adherence.planChanged": { text: "{date} ന് മരുന്ന് ക്രമം മാറ്റി", reviewed: false },
  "adherence.noPlan": { text: "ഇതുവരെ മരുന്നുകളൊന്നുമില്ല.", reviewed: false },
};
