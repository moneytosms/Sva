import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/telegram";

// Machine drafts; reviewed stays false until native review.
const m: Record<K, string> = {
  "telegram.heading": "ടെലിഗ്രാം",
  "telegram.signedOut": "ടെലിഗ്രാം ബന്ധിപ്പിക്കാൻ സൈൻ ഇൻ ചെയ്യുക.",
  "telegram.loading": "ടെലിഗ്രാം പരിശോധിക്കുന്നു...",
  "telegram.notConfigured": "ഈ സെർവറിൽ ടെലിഗ്രാം ഇതുവരെ സജ്ജമാക്കിയിട്ടില്ല.",
  "telegram.explain": "ടെലിഗ്രാം സന്ദേശങ്ങൾ എൻഡ്-ടു-എൻഡ് എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല. ഓർമ്മപ്പെടുത്തലോ SOS അറിയിപ്പോ പോലുള്ള ചെറിയ സന്ദേശങ്ങൾ മാത്രമാണ് Sva അയക്കുന്നത്, പൂർണ്ണ രേഖകൾ ഒരിക്കലുമല്ല.",
  "telegram.connect": "ടെലിഗ്രാം ബന്ധിപ്പിക്കുക",
  "telegram.preparing": "ലിങ്ക് തയ്യാറാക്കുന്നു...",
  "telegram.open": "ടെലിഗ്രാം തുറക്കുക",
  "telegram.waiting": "ടെലിഗ്രാമിൽ Start അമർത്തുക, എന്നിട്ട് വീണ്ടും പരിശോധിക്കുക തിരഞ്ഞെടുക്കുക.",
  "telegram.check": "വീണ്ടും പരിശോധിക്കുക",
  "telegram.expired": "ആ ലിങ്ക് കാലഹരണപ്പെട്ടു. പുതിയത് ഉണ്ടാക്കുക.",
  "telegram.linked": "ടെലിഗ്രാം ബന്ധിപ്പിച്ചിരിക്കുന്നു.",
  "telegram.linkedOn": "{date} ന് ബന്ധിപ്പിച്ചു.",
  "telegram.disconnect": "ടെലിഗ്രാം വേർപെടുത്തുക",
  "telegram.disconnecting": "വേർപെടുത്തുന്നു...",
  "telegram.disconnected": "ടെലിഗ്രാം വേർപെടുത്തി.",
  "telegram.failed": "അത് നടന്നില്ല. വീണ്ടും ശ്രമിക്കുക.",
};

export const ml: FeatureCatalog<K>["ml"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
