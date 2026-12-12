import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/sos";

<<<<<<< HEAD
type Plain = string | { one: string; other: string } | TranslatedMessageValue;
=======
type Plain = string | { one: string; other: string };
type ReviewedKey = Exclude<K, "sos.alert.deviceOnly">;
>>>>>>> origin/issue/276-device-only-journey
// Reviewed by a fluent reader (docs/i18n-review.md).
const m: Record<ReviewedKey, Plain> = {
  "sos.button": "SOS",
  "sos.button.hint": "2 സെക്കൻഡ് അമർത്തിപ്പിടിക്കുക",
  "sos.button.counter": "പിടിക്കുക {n} സെ",
  "sos.button.description": "അടിയന്തര കാർഡ് തുറക്കാനും കുടുംബത്തിന് അലർട്ട് അയക്കാനും 2 സെക്കൻഡ് അമർത്തിപ്പിടിക്കുക",
  "sos.button.descriptionLocal": "അടിയന്തര കാർഡ് തുറക്കാൻ 2 സെക്കൻഡ് അമർത്തിപ്പിടിക്കുക",
  "sos.open": "SOS തുറക്കുക",
  "sos.confirm.title": "SOS തുടങ്ങണോ?",
  "sos.confirm.start": "തുടങ്ങുക",
  "sos.confirm.notNow": "ഇപ്പോൾ വേണ്ട",
  "sos.screen.label": "SOS",
  "sos.close": "അടയ്ക്കുക",
  "sos.call112": "112 വിളിക്കുക",
  "sos.call108": "108 വിളിക്കുക",
  "sos.fixed": "ഇത് അടിയന്തരാവസ്ഥയാണെങ്കിൽ ഇപ്പോൾ 112 വിളിക്കുക. Sva നിങ്ങൾക്കായി ആരെയും വിളിക്കില്ല.",
  "sos.alert.window": "{n} സെക്കൻഡിൽ കുടുംബത്തിന് അലർട്ട് പോകും",
  "sos.alert.cancel": "അലർട്ട് റദ്ദാക്കുക",
  "sos.alert.sending": "അലർട്ട് അയയ്ക്കുന്നു",
  "sos.alert.sent": {
    one: "{count} പേർക്ക് അലർട്ട് അയച്ചു. അവർ ഉടൻ കണ്ടെന്നു വരില്ല. അടിയന്തര സാഹചര്യത്തിൽ 112 വിളിക്കുക.",
    other: "{count} പേർക്ക് അലർട്ട് അയച്ചു. അവർ ഉടൻ കണ്ടെന്നു വരില്ല. അടിയന്തര സാഹചര്യത്തിൽ 112 വിളിക്കുക.",
  },
  "sos.alert.queued": "ഓഫ്‌ലൈൻ. നിങ്ങൾ ഓൺലൈനിലാകുകയും Sva തുറന്നിരിക്കുകയും ചെയ്യുമ്പോൾ അലർട്ട് അയയ്ക്കും.",
  "sos.alert.cancelled": "അലർട്ട് റദ്ദാക്കി. ഒന്നും അയച്ചിട്ടില്ല.",
  "sos.alert.none": "SOS അലർട്ടുകൾക്കായി കുടുംബത്തെ ചേർത്തിട്ടില്ല. കാർഡും വിളി ബട്ടണുകളും പ്രവർത്തിക്കും.",
  "sos.alert.notSignedIn": "നിങ്ങൾ സൈൻ ഇൻ ചെയ്തിട്ടില്ല, അതിനാൽ കുടുംബത്തിന് അലർട്ട് അയച്ചിട്ടില്ല. കാർഡും വിളി ബട്ടണുകളും പ്രവർത്തിക്കും.",
  "sos.alert.failed": "അലർട്ട് അയച്ചില്ല. ആരെയെങ്കിലും നേരിട്ട് വിളിക്കുക.",
  "sos.alert.expired": "അലർട്ട് അയച്ചില്ല.",
  "sos.location.include": "എന്റെ ഏകദേശ സ്ഥാനം ഉൾപ്പെടുത്തുക",
  "sos.location.getting": "സ്ഥാനം എടുക്കുന്നു",
  "sos.location.included": "സ്ഥാനം ഉൾപ്പെടുത്തും",
  "sos.location.unavailable": "സ്ഥാനം ലഭ്യമല്ല",
  "sos.details": "വായിച്ചുകേൾപ്പിക്കാനുള്ള വിവരങ്ങൾ",
  "sos.place.label": "സ്ഥലം",
  "sos.happened.label": "എന്താണ് സംഭവിച്ചത്",
  "sos.read": "ഉറക്കെ വായിക്കുക",
  "sos.stop": "നിർത്തുക",
  "sos.script.who": "ഇത് {name}.",
  "sos.script.whoAge": "ഇത് {name}, {age}.",
  "sos.script.age": "{age}.",
  "sos.script.place": "സ്ഥലം: {value}.",
  "sos.script.bloodGroup": "രക്തഗ്രൂപ്പ്: {value}.",
  "sos.script.conditions": "അസുഖങ്ങൾ: {value}.",
  "sos.script.medicines": "മരുന്നുകൾ: {value}.",
  "sos.script.allergies": "അലർജികൾ: {value}.",
  "sos.script.contacts": "ബന്ധപ്പെടേണ്ടവർ: {value}.",
  "sos.script.happened": "എന്താണ് സംഭവിച്ചത്: {value}.",
  "sos.msg.body": "എനിക്ക് സഹായം വേണം. ഇത് Sva-യിൽ നിന്നുള്ള SOS ആണ്.",
  "sos.msg.location": "എന്റെ സ്ഥലം: {link}",
  "sos.texts.window": "{n} സെക്കൻഡിൽ സന്ദേശങ്ങൾ പോകും",
  "sos.texts.messaging": "{names}-ന് സന്ദേശം അയക്കുന്നു",
  "sos.texts.sent": "{names}-ന് സന്ദേശം അയച്ചു",
  "sos.texts.failed": "സന്ദേശം അയക്കാനായില്ല. താഴെയുള്ള ബട്ടണുകൾ ഉപയോഗിക്കുക.",
  "sos.texts.sms": "SMS",
  "sos.texts.whatsapp": "WhatsApp",
  "sos.texts.smsAria": "{name}-ന് SMS",
  "sos.texts.whatsappAria": "{name}-ന് WhatsApp",
  "sos.card.expand": "മുഴുവൻ കാർഡ് കാണിക്കുക",
  "sos.card.collapse": "കുറച്ച് കാണിക്കുക",
  "sos.settings.heading": "SOS കോൺടാക്റ്റുകൾ",
  "sos.settings.toggle": "SOS-ൽ {name}-ന് സന്ദേശം അയക്കുക",
  "sos.settings.noPhone": "ഫോൺ നമ്പർ ഇല്ല",
  "sos.settings.limit": "പരമാവധി 3 കോൺടാക്റ്റുകൾ.",
  "sos.settings.none": "കാർഡിൽ ഇതുവരെ കോൺടാക്റ്റുകൾ ഇല്ല.",
  "sos.settings.edit": "കാർഡിൽ കോൺടാക്റ്റുകൾ ചേർക്കുക",
  "sos.settings.auto": "SOS-ൽ സ്വയം സന്ദേശം അയക്കുക",
  "sos.settings.autoNote": "5 സെക്കൻഡ് റദ്ദാക്കൽ സമയത്തിന് ശേഷം അയക്കും.",
  "sos.settings.denied": "SMS അനുവദിച്ചില്ല. Android ക്രമീകരണത്തിൽ Sva-യ്ക്ക് SMS അനുവദിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  "sos.settings.saveFailed": "സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
  // Pending native review (#282).
  "sos.bystander.note": { text: "ഇത് മറ്റൊരാളെക്കുറിച്ചാണ്. അവരുടെ വിവരങ്ങൾ കാണിക്കുന്നില്ല.", reviewed: false },
  "sos.bystander.show": { text: "{name}-ന്റെ അടിയന്തര കാർഡ് കാണിക്കുക", reviewed: false },
  "sos.bystander.texts": { text: "SOS കോൺടാക്റ്റുകൾക്ക് സന്ദേശം അയക്കുന്നു", reviewed: false },
  "sos.bystander.textsSent": { text: "SOS കോൺടാക്റ്റുകൾക്ക് സന്ദേശങ്ങൾ അയച്ചു", reviewed: false },
  "sos.bystander.textsFailed": { text: "സന്ദേശങ്ങൾ അയക്കാനായില്ല. സ്വയം അയക്കാൻ കാർഡ് കാണിക്കുക.", reviewed: false },
};

<<<<<<< HEAD
export const ml: FeatureCatalog<K>["ml"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: true } : "reviewed" in v ? v : { ...v, reviewed: true }])) as Record<K, TranslatedMessageValue>;
=======
export const ml: FeatureCatalog<K>["ml"] = {
  ...(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: true } : { ...v, reviewed: true }])) as Record<ReviewedKey, TranslatedMessageValue>),
  "sos.alert.deviceOnly": {
    text: "നിങ്ങളുടെ പരിചരണ വലയത്തിലേക്ക് SOS അലർട്ടുകൾ അയക്കാൻ Sva സെർവർ ആവശ്യമാണ്. 112 വിളിക്കുക അല്ലെങ്കിൽ നിങ്ങളുടെ കോൺടാക്റ്റുകൾക്ക് സന്ദേശം അയക്കുക.",
    reviewed: false,
  },
};
>>>>>>> origin/issue/276-device-only-journey
