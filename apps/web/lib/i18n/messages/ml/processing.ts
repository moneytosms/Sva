import type { FeatureCatalog } from "../../types";
import type { K } from "../en/processing";

export const ml: FeatureCatalog<K>["ml"] = {
  "processing.heading": { text: "പ്രോസസ്സിംഗ് നടക്കുന്നത് എവിടെ", reviewed: false },
  "processing.legend": { text: "ശബ്ദവും നിർദ്ദേശങ്ങളും എവിടെ പ്രോസസ്സ് ചെയ്യണം എന്ന് തിരഞ്ഞെടുക്കുക", reviewed: false },
  "processing.option.device": { text: "ഈ ഉപകരണത്തിൽ മാത്രം", reviewed: false },
  "processing.option.server": { text: "ശബ്ദത്തിനും നിർദ്ദേശങ്ങൾക്കും Sva സെർവർ ഉപയോഗിക്കുക", reviewed: false },
  "processing.device.voiceSoon": { text: "ഉപകരണത്തിൽ തന്നെ ശബ്ദം ഉടൻ വരും. അതുവരെ ശബ്ദത്തിനും Ayu-വിന്റെ മറുപടികൾക്കും Sva സെർവർ വേണം.", reviewed: false },
  "processing.device.heading": { text: "ഈ ഉപകരണത്തിൽ മാത്രമായി പ്രവർത്തിക്കുന്നവ", reviewed: false },
  "processing.device.typed": { text: "ടൈപ്പ് ചെയ്ത ചോദ്യങ്ങൾ", reviewed: false },
  "processing.device.transcript": { text: "ട്രാൻസ്ക്രിപ്റ്റ് സ്വയം ടൈപ്പ് ചെയ്യൽ", reviewed: false },
  "processing.device.review": { text: "പരിശോധിച്ച് സ്ഥിരീകരിക്കൽ", reviewed: false },
  "processing.device.reminders": { text: "ഓർമ്മപ്പെടുത്തലുകൾ", reviewed: false },
  "processing.device.emergency": { text: "അടിയന്തര കാർഡ്", reviewed: false },
  "processing.device.call": { text: "112 വിളിക്കൽ", reviewed: false },
  "processing.server.heading": { text: "Sva സെർവർ ആവശ്യമുള്ളവ", reviewed: false },
  "processing.server.speech": { text: "സെർവർ വഴിയുള്ള ശബ്ദം തിരിച്ചറിയലും കേൾപ്പിക്കലും", reviewed: false },
  "processing.server.suggestions": { text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്നുള്ള നിർദ്ദേശങ്ങൾ", reviewed: false },
  "processing.server.account": { text: "അക്കൗണ്ട്", reviewed: false },
  "processing.server.circle": { text: "പരിചരണ വലയം", reviewed: false },
  "processing.server.telegram": { text: "Telegram", reviewed: false },
  "processing.saved": { text: "സേവ് ചെയ്തു.", reviewed: false },
  "processing.saveFailed": { text: "സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "processing.status.deviceOnly": { text: "ഈ ഉപകരണത്തിൽ മാത്രം. സെർവറിൽ നിന്നുള്ള ശബ്ദവും നിർദ്ദേശങ്ങളും ഓഫാണ്.", reviewed: false },
};
