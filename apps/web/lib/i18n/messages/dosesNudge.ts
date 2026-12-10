import type { FeatureCatalog } from "../types";

const en = {
  "dosesNudge.title": "Not-reported nudges",
  "dosesNudge.intro": "Caregivers with alert permission will not receive not-reported nudges for muted medicines.",
  "dosesNudge.muteMeta": "Mute not-reported nudges for this medicine",
  "dosesNudge.empty": "No medicines to show yet.",
  "dosesNudge.signedOut": "Sign in to send dose nudges to your caregivers.",
  "dosesNudge.loadFailed": "Could not load nudge settings. Try again later.",
  "dosesNudge.saveFailed": "Could not save this change. Try again.",
} as const;

type K = keyof typeof en;

export const dosesNudge: FeatureCatalog<K> = {
  en,
  ml: {
    "dosesNudge.title": { text: "റിപ്പോർട്ട് ചെയ്യാത്തതിനുള്ള ഓർമ്മപ്പെടുത്തലുകൾ", reviewed: false },
    "dosesNudge.intro": { text: "അലേർട്ട് അനുമതിയുള്ള പരിചരിക്കുന്നവർക്ക് നിശബ്ദമാക്കിയ മരുന്നുകൾക്ക് റിപ്പോർട്ട് ചെയ്യാത്തതിനുള്ള ഓർമ്മപ്പെടുത്തലുകൾ ലഭിക്കില്ല.", reviewed: false },
    "dosesNudge.muteMeta": { text: "ഈ മരുന്നിന് റിപ്പോർട്ട് ചെയ്യാത്തതിനുള്ള ഓർമ്മപ്പെടുത്തലുകൾ നിശബ്ദമാക്കുക", reviewed: false },
    "dosesNudge.empty": { text: "ഇതുവരെ കാണിക്കാൻ മരുന്നുകളൊന്നുമില്ല.", reviewed: false },
    "dosesNudge.signedOut": { text: "മരുന്ന് ഓർമ്മപ്പെടുത്തലുകൾ പരിചരിക്കുന്നവർക്ക് അയയ്ക്കാൻ സൈൻ ഇൻ ചെയ്യുക.", reviewed: false },
    "dosesNudge.loadFailed": { text: "ഓർമ്മപ്പെടുത്തൽ ക്രമീകരണങ്ങൾ ലോഡ് ചെയ്യാനായില്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
    "dosesNudge.saveFailed": { text: "ഈ മാറ്റം സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  },
  hi: {
    "dosesNudge.title": { text: "दवा न दर्ज होने की याद दिलाने वाले संदेश", reviewed: false },
    "dosesNudge.intro": { text: "अलर्ट की अनुमति वाले देखभालकर्ताओं को म्यूट की गई दवाओं के लिए दवा न दर्ज होने के संदेश नहीं मिलेंगे।", reviewed: false },
    "dosesNudge.muteMeta": { text: "इस दवा के लिए दवा न दर्ज होने के संदेश म्यूट करें", reviewed: false },
    "dosesNudge.empty": { text: "अभी दिखाने के लिए कोई दवा नहीं है।", reviewed: false },
    "dosesNudge.signedOut": { text: "देखभालकर्ताओं को खुराक के संदेश भेजने के लिए साइन इन करें।", reviewed: false },
    "dosesNudge.loadFailed": { text: "याद दिलाने की सेटिंग लोड नहीं हो सकीं। बाद में फिर से कोशिश करें।", reviewed: false },
    "dosesNudge.saveFailed": { text: "यह बदलाव सहेजा नहीं जा सका। फिर से कोशिश करें।", reviewed: false },
  },
};
