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
  "sos.button.hint": "2 सेकंड दबाए रखें",
  "sos.button.counter": "दबाए रखें {n} सेकंड",
  "sos.button.description": "आपातकालीन कार्ड खोलने और परिवार को अलर्ट भेजने के लिए 2 सेकंड दबाए रखें",
  "sos.button.descriptionLocal": "आपातकालीन कार्ड खोलने के लिए 2 सेकंड दबाए रखें",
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
  "sos.msg.body": "मुझे मदद चाहिए। यह Sva से SOS है।",
  "sos.msg.location": "मेरी जगह: {link}",
  "sos.texts.window": "{n} सेकंड में संदेश जाएंगे",
  "sos.texts.messaging": "{names} को संदेश",
  "sos.texts.sent": "{names} को संदेश भेजा गया",
  "sos.texts.failed": "संदेश नहीं भेजे जा सके। नीचे के बटन इस्तेमाल करें।",
  "sos.texts.sms": "SMS",
  "sos.texts.whatsapp": "WhatsApp",
  "sos.texts.smsAria": "{name} को SMS",
  "sos.texts.whatsappAria": "{name} को WhatsApp",
  "sos.card.expand": "पूरा कार्ड दिखाएं",
  "sos.card.collapse": "कम दिखाएं",
  "sos.settings.heading": "SOS संपर्क",
  "sos.settings.toggle": "SOS पर {name} को संदेश भेजें",
  "sos.settings.noPhone": "फ़ोन नंबर नहीं है",
  "sos.settings.limit": "अधिकतम 3 संपर्क।",
  "sos.settings.none": "कार्ड में अभी कोई संपर्क नहीं है।",
  "sos.settings.edit": "कार्ड में संपर्क जोड़ें",
  "sos.settings.auto": "SOS पर अपने आप संदेश भेजें",
  "sos.settings.autoNote": "5 सेकंड रद्द करने के समय के बाद भेजा जाएगा।",
  "sos.settings.denied": "SMS की अनुमति नहीं मिली। Android सेटिंग में Sva को SMS की अनुमति दें और फिर कोशिश करें।",
  "sos.settings.saveFailed": "सहेजा नहीं जा सका। फिर कोशिश करें।",
  // Pending native review (#282).
  "sos.bystander.note": { text: "यह किसी और के बारे में है। उनकी जानकारी नहीं दिखाई जा रही है।", reviewed: false },
  "sos.bystander.show": { text: "{name} का आपातकालीन कार्ड दिखाएं", reviewed: false },
  "sos.bystander.texts": { text: "SOS संपर्कों को संदेश भेजे जा रहे हैं", reviewed: false },
  "sos.bystander.textsSent": { text: "SOS संपर्कों को संदेश भेजे गए", reviewed: false },
  "sos.bystander.textsFailed": { text: "संदेश नहीं भेजे जा सके। खुद भेजने के लिए कार्ड दिखाएं।", reviewed: false },
};

<<<<<<< HEAD
export const hi: FeatureCatalog<K>["hi"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: true } : "reviewed" in v ? v : { ...v, reviewed: true }])) as Record<K, TranslatedMessageValue>;
=======
export const hi: FeatureCatalog<K>["hi"] = {
  ...(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? { text: v, reviewed: true } : { ...v, reviewed: true }])) as Record<ReviewedKey, TranslatedMessageValue>),
  "sos.alert.deviceOnly": {
    text: "आपकी देखभाल मंडली को SOS अलर्ट भेजने के लिए Sva सर्वर की ज़रूरत है। 112 पर कॉल करें या अपने संपर्कों को संदेश भेजें।",
    reviewed: false,
  },
};
>>>>>>> origin/issue/276-device-only-journey
