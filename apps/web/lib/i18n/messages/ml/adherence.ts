import type { FeatureCatalog } from "../../types";
import type { K } from "../en/adherence";

export const ml: FeatureCatalog<K>["ml"] = {
  "adherence.heading": { text: "കഴിഞ്ഞ 14 ദിവസം", reviewed: true },
  "adherence.taken": { text: "രേഖപ്പെടുത്തിയത്: കഴിച്ചു", reviewed: true },
  "adherence.skipped": { text: "രേഖപ്പെടുത്തിയത്: ഒഴിവാക്കി", reviewed: true },
  "adherence.notReported": { text: "റിപ്പോർട്ട് ചെയ്തിട്ടില്ല", reviewed: true },
  "adherence.notReportedYet": { text: "ഇതുവരെ രേഖപ്പെടുത്തിയിട്ടില്ല", reviewed: true },
  "adherence.cellLabel": { text: "{date}: {state}", reviewed: true },
  "adherence.planChanged": { text: "{date} ന് മരുന്ന് ക്രമം മാറ്റി", reviewed: true },
  "adherence.noPlan": { text: "ഇതുവരെ മരുന്നുകളൊന്നുമില്ല.", reviewed: true },
};
