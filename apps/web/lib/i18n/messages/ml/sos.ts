import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/sos";

type Plain = string | { one: string; other: string };
// Machine drafts; reviewed stays false until native review.
const m: Record<K, Plain> = {
  "sos.button": "SOS",
  "sos.button.hint": "2 സെക്കൻഡ് അമർത്തിപ്പിടിക്കുക",
  "sos.button.counter": "പിടിക്കുക {n} സെ",
  "sos.button.description": "അടിയന്തര കാർഡ് തുറക്കാനും കുടുംബത്തിന് അലർട്ട് അയക്കാനും 2 സെക്കൻഡ് അമർത്തിപ്പിടിക്കുക",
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
};

export const ml: FeatureCatalog<K>["ml"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: false } : { ...v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
