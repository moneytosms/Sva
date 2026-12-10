import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/notifications";

// Machine drafts; reviewed stays false until native review.
const m: Record<K, string> = {
  "notifications.heading": "അറിയിപ്പുകൾ",
  "notifications.signedOut": "ഈ ഉപകരണത്തിൽ കുടുംബ അപ്‌ഡേറ്റുകൾ ലഭിക്കാൻ സൈൻ ഇൻ ചെയ്യുക.",
  "notifications.devBuild": "ഇൻസ്റ്റാൾ ചെയ്ത അല്ലെങ്കിൽ പ്രൊഡക്ഷൻ പതിപ്പിൽ അറിയിപ്പുകൾ പ്രവർത്തിക്കുന്നു.",
  "notifications.native": "Android ആപ്പിൽ, മരുന്ന് ഓർമ്മപ്പെടുത്തലുകൾ ഫോണിന്റെ അലാറങ്ങൾ ഉപയോഗിക്കുന്നു (ക്രമീകരണങ്ങൾ, ഓർമ്മപ്പെടുത്തലുകൾ). കുടുംബ അപ്ഡേറ്റ് അറിയിപ്പുകൾ Android ആപ്പിൽ ഇതുവരെ ലഭ്യമല്ല.",
  "notifications.unsupported": "ഈ ബ്രൗസറിന് Sva അറിയിപ്പുകൾ കാണിക്കാൻ കഴിയില്ല.",
  "notifications.needsInstall": "iPhone-ൽ, ആദ്യം Sva നിങ്ങളുടെ ഹോം സ്ക്രീനിൽ ചേർക്കുക.",
  "notifications.installLink": "Sva ഇൻസ്റ്റാൾ ചെയ്യുന്ന വിധം",
  "notifications.denied": "Sva-യ്ക്കുള്ള അറിയിപ്പുകൾ തടഞ്ഞിരിക്കുന്നു. നിങ്ങളുടെ ബ്രൗസറിന്റെ സൈറ്റ് ക്രമീകരണങ്ങളിൽ വീണ്ടും അനുവദിക്കാം.",
  "notifications.notConfigured": "ഈ സെർവറിൽ അറിയിപ്പുകൾ ഇതുവരെ സജ്ജമാക്കിയിട്ടില്ല.",
  "notifications.explain": "\"Sva: you have an update\" എന്നു മാത്രമേ അറിയിപ്പ് പറയൂ, ആരോഗ്യ വിവരങ്ങൾ ഒരിക്കലും ഉണ്ടാകില്ല. എത്തുമെന്ന് ഉറപ്പില്ല. അറിയിപ്പ് അയക്കുന്നത് Sva സെർവറാണ്.",
  "notifications.turnOn": "അറിയിപ്പുകൾ ഓണാക്കുക",
  "notifications.turnOff": "ഓഫാക്കുക",
  "notifications.on": "ഈ ഉപകരണത്തിൽ അറിയിപ്പുകൾ ഓണാണ്.",
  "notifications.off": "ഈ ഉപകരണത്തിൽ അറിയിപ്പുകൾ ഓഫാണ്.",
  "notifications.failed": "അറിയിപ്പുകൾ മാറ്റാൻ കഴിഞ്ഞില്ല. വീണ്ടും ശ്രമിക്കുക.",
  "notifications.working": "പ്രവർത്തിക്കുന്നു...",
};

export const ml: FeatureCatalog<K>["ml"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
