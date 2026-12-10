import type { FeatureCatalog } from "../../types";
import type { K } from "../en/voice";

export const ml: FeatureCatalog<K>["ml"] = {
  "voice.listening.label": { text: "കേൾക്കുന്നു", reviewed: false },
  "voice.listening.autoEnd": { text: "{elapsed} / {limit}. കേൾക്കുന്നു. നിങ്ങൾ നിർത്തുമ്പോൾ ഞാൻ സ്വയം നിർത്തും.", reviewed: false },
  "voice.listening.manual": { text: "{elapsed} / {limit}. സംസാരിച്ചു കഴിഞ്ഞാൽ നിർത്തുക അമർത്തുക.", reviewed: false },
  "voice.settings.heading": { text: "Ayu-യുമായി സംസാരിക്കുമ്പോൾ", reviewed: false },
  "voice.bargeIn.label": { text: "Ayu സംസാരിക്കുമ്പോൾ ഇടയിൽ കയറാൻ അനുവദിക്കുക", reviewed: false },
  "voice.bargeIn.note": { text: "ഹെഡ്ഫോൺ ഉപയോഗിച്ചാൽ ഏറ്റവും നന്നായി പ്രവർത്തിക്കും. ലൗഡ്സ്പീക്കറിൽ Ayu സ്വന്തം ശബ്ദം കേട്ടേക്കാം. നിങ്ങൾ സംസാരിച്ചാൽ Ayu നിർത്തി കേൾക്കും. ഒന്നും റെക്കോർഡ് ചെയ്യുകയോ അയയ്ക്കുകയോ ചെയ്യില്ല.", reviewed: false },
  "voice.endSilence.legend": { text: "നിങ്ങൾ സംസാരം നിർത്തിയ ശേഷം Ayu എത്ര നേരം കാത്തിരിക്കും", reviewed: false },
  "voice.endSilence.quick": { text: "വേഗത്തിൽ (0.7 സെ.)", reviewed: false },
  "voice.endSilence.normal": { text: "സാധാരണ (0.9 സെ.)", reviewed: false },
  "voice.endSilence.slow": { text: "പതുക്കെ (1.3 സെ.)", reviewed: false },
  "voice.settings.saved": { text: "ഈ ഉപകരണത്തിൽ സേവ് ചെയ്തു.", reviewed: false },
  "voice.bargeIn.go": { text: "പറഞ്ഞോളൂ, ഞാൻ കേൾക്കുന്നു.", reviewed: false },
  "voice.bargeIn.selfTrigger": { text: "Ayu സ്വന്തം ശബ്ദം കേട്ടു, അതിനാൽ ഇടയിൽ കയറൽ തൽക്കാലം ഓഫ് ആണ്. നിർത്തുക അമർത്തുക, അല്ലെങ്കിൽ ഹെഡ്ഫോൺ ഉപയോഗിക്കുക.", reviewed: false },
  "voice.bargeIn.micOn": { text: "ഇടയിൽ സംസാരിക്കാൻ മൈക്ക് ഓണാണ്", reviewed: false },
};
