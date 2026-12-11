import type { FeatureCatalog } from "../../types";
import type { K } from "../en/account";

export const hi: FeatureCatalog<K>["hi"] = {
  "account.heading": { text: "खाता", reviewed: false },
  "account.loading": { text: "खाता जाँचा जा रहा है", reviewed: false },
  "account.signIn.emailLabel": { text: "ईमेल पता", reviewed: false },
  "account.signIn.sendCode": { text: "कोड भेजें", reviewed: false },
  "account.signIn.codeSent": {
    text: "हमने {email} पर 6 अंकों का कोड भेजा है। इसे नीचे दर्ज करें। कोड 10 मिनट में समाप्त हो जाएगा।",
    reviewed: false,
  },
  "account.signIn.codeLabel": { text: "6 अंकों का कोड", reviewed: false },
  "account.signIn.verify": { text: "साइन इन करें", reviewed: false },
  "account.signIn.verifying": { text: "कोड जाँचा जा रहा है", reviewed: false },
  "account.signIn.changeEmail": { text: "ईमेल बदलें", reviewed: false },
  "account.signIn.processing": {
    text: "खाता साइन-इन Sva सर्वर पर चलता है। आपके स्वास्थ्य रिकॉर्ड इसी डिवाइस पर रहते हैं।",
    reviewed: false,
  },
  "account.signedIn.asEmail": {
    text: "इस खाते से साइन इन है: {email}",
    reviewed: false,
  },
  "account.signedIn.admin": { text: "एडमिन", reviewed: false },
  "account.signedIn.adminConsole": { text: "एडमिन कंसोल खोलें", reviewed: false },
  "account.signedIn.signOut": { text: "साइन आउट करें", reviewed: false },
  "account.signedIn.signingOut": {
    text: "साइन आउट हो रहा है",
    reviewed: false,
  },
  "account.delete.start": { text: "मेरा सर्वर खाता हटाएँ", reviewed: false },
  "account.delete.copy": {
    text: "Sva सर्वर से आपका खाता, केयरगिवर लिंक, साझा सारांश, पुश/Telegram लिंक और डोनर प्रोफ़ाइल हट जाएंगे। इस डिवाइस के स्वास्थ्य रिकॉर्ड नहीं बदले जाएंगे। यह वापस नहीं हो सकता।",
    reviewed: false,
  },
  "account.delete.confirm": {
    text: "हाँ, मेरा सर्वर खाता हटाएँ",
    reviewed: false,
  },
  "account.delete.deleting": {
    text: "सर्वर खाता हटाया जा रहा है",
    reviewed: false,
  },
  "account.delete.cancel": { text: "रद्द करें", reviewed: false },
  "account.delete.done": {
    text: "आपका सर्वर खाता हटा दिया गया है। इस डिवाइस के स्वास्थ्य रिकॉर्ड अब भी मौजूद हैं।",
    reviewed: false,
  },
  "account.error.invalidEmail": {
    text: "मान्य ईमेल पता दर्ज करें।",
    reviewed: false,
  },
  "account.error.invalidCode": {
    text: "कोड मेल नहीं खाया। सबसे नया ईमेल देखें और फिर कोशिश करें।",
    reviewed: false,
  },
  "account.error.codeExpired": {
    text: "यह कोड अब इस्तेमाल नहीं किया जा सकता। नया कोड भेजें।",
    reviewed: false,
  },
  "account.error.rateLimited": {
    text: "बहुत ज़्यादा प्रयास हो गए। कुछ मिनट बाद फिर कोशिश करें।",
    reviewed: false,
  },
  "account.error.network": {
    text: "Sva सर्वर तक नहीं पहुँच सके। आप इस डिवाइस पर Sva चलाते रह सकते हैं, बाद में फिर कोशिश करें।",
    reviewed: false,
  },
  "account.error.generic": {
    text: "Sva सर्वर पर कुछ गड़बड़ हुई। इस डिवाइस पर कुछ नहीं बदला गया।",
    reviewed: false,
  },
  "account.onboardingLink": {
    text: "परिवार को जोड़ने के लिए साइन इन करें (वैकल्पिक)",
    reviewed: false,
  },
  "account.settings.title": { text: "सेटिंग्स", reviewed: false },
  "account.signIn.step1": { text: "चरण 1/2: आपका ईमेल", reviewed: false },
  "account.signIn.step2": { text: "चरण 2/2: 6 अंकों का कोड", reviewed: false },
  "account.signIn.subtitle": {
    text: "परिवार के केयरगिवर, आश्रितों या ब्लड डोनर सर्कल से जुड़ने के लिए साइन इन करें।",
    reviewed: false,
  },
  "account.gate.heading": { text: "यह पेज खोलने के लिए साइन इन करें", reviewed: false },
  "account.gate.copy": {
    text: "परिवार साझाकरण, आश्रितों और ब्लड डोनर सर्कल के लिए खाते की आवश्यकता है। आपके स्वास्थ्य रिकॉर्ड इसी डिवाइस पर रहते हैं।",
    reviewed: false,
  },
  "account.gate.signIn": { text: "साइन इन", reviewed: false },
};
