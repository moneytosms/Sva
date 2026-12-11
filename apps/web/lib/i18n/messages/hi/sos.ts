import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/sos";

type Plain = string | { one: string; other: string };
// Machine drafts; reviewed stays false until native review.
const m: Record<K, Plain> = {
  "sos.button": "SOS",
  "sos.button.hint": "2 सेकंड दबाए रखें",
  "sos.button.counter": "दबाए रखें {n} सेकंड",
  "sos.button.description": "आपातकालीन कार्ड खोलने और परिवार को अलर्ट भेजने के लिए 2 सेकंड दबाए रखें",
  "sos.open": "SOS खोलें",
  "sos.confirm.title": "SOS शुरू करें?",
  "sos.confirm.start": "शुरू करें",
  "sos.confirm.notNow": "अभी नहीं",
  "sos.screen.label": "SOS",
  "sos.close": "बंद करें",
  "sos.call112": "112 पर कॉल करें",
  "sos.call108": "108 पर कॉल करें",
  "sos.fixed": "अगर यह आपातकाल है, तो अभी 112 पर कॉल करें। Sva आपके लिए किसी को कॉल नहीं करता।",
  "sos.alert.window": "{n} सेकंड में परिवार को अलर्ट जाएगा",
  "sos.alert.cancel": "अलर्ट रद्द करें",
  "sos.alert.sending": "अलर्ट भेजा जा रहा है",
  "sos.alert.sent": {
    one: "{count} व्यक्ति को अलर्ट भेजा गया। हो सकता है वे इसे तुरंत न देखें। आपातकाल में 112 पर कॉल करें।",
    other: "{count} लोगों को अलर्ट भेजा गया। हो सकता है वे इसे तुरंत न देखें। आपातकाल में 112 पर कॉल करें।",
  },
  "sos.alert.queued": "ऑफ़लाइन। जब आप ऑनलाइन होंगे और Sva खुला होगा, तब अलर्ट भेजा जाएगा।",
  "sos.alert.cancelled": "अलर्ट रद्द किया गया। कुछ नहीं भेजा गया।",
  "sos.alert.none": "SOS अलर्ट के लिए परिवार सेट नहीं है। कार्ड और कॉल बटन फिर भी काम करते हैं।",
  "sos.alert.notSignedIn": "आपने साइन इन नहीं किया है, इसलिए परिवार को अलर्ट नहीं भेजा गया। कार्ड और कॉल बटन फिर भी काम करते हैं।",
  "sos.alert.failed": "अलर्ट नहीं भेजा गया। किसी को सीधे कॉल करें।",
  "sos.alert.expired": "अलर्ट नहीं भेजा गया।",
  "sos.location.include": "मेरी अनुमानित लोकेशन शामिल करें",
  "sos.location.getting": "लोकेशन ली जा रही है",
  "sos.location.included": "लोकेशन शामिल की जाएगी",
  "sos.location.unavailable": "लोकेशन उपलब्ध नहीं है",
  "sos.details": "पढ़कर सुनाने के लिए जानकारी",
  "sos.place.label": "जगह",
  "sos.happened.label": "क्या हुआ",
  "sos.read": "ज़ोर से पढ़ें",
  "sos.stop": "रोकें",
  "sos.script.who": "यह {name} हैं।",
  "sos.script.whoAge": "यह {name} हैं, {age}।",
  "sos.script.age": "{age}।",
  "sos.script.place": "जगह: {value}।",
  "sos.script.bloodGroup": "ब्लड ग्रुप: {value}।",
  "sos.script.conditions": "बीमारियाँ: {value}।",
  "sos.script.medicines": "दवाइयाँ: {value}।",
  "sos.script.allergies": "एलर्जी: {value}।",
  "sos.script.contacts": "संपर्क: {value}।",
  "sos.script.happened": "क्या हुआ: {value}।",
};

export const hi: FeatureCatalog<K>["hi"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: false } : { ...v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
