import type { FeatureCatalog } from "../../types";
import type { K } from "../en/cloudSpeech";

export const hi: FeatureCatalog<K>["hi"] = {
  "cloudSpeech.title": { text: "क्लाउड स्पीच ({provider})", reviewed: false },
  "cloudSpeech.provider.sarvam": { text: "Sarvam AI", reviewed: false },
  "cloudSpeech.provider.azure": { text: "Microsoft Azure Speech", reviewed: false },
  "cloudSpeech.place": { text: "प्रोसेसिंग की जगह: {provider}, Sva सर्वर के बाहर। Sva का सर्वर आपका अनुरोध सिर्फ आगे भेजता है और उसे सहेजता नहीं।", reviewed: false },
  "cloudSpeech.record.title": { text: "ट्रांसक्रिप्शन के लिए {provider} इस्तेमाल करें", reviewed: false },
  "cloudSpeech.record.body": { text: "आपकी रिकॉर्ड की गई आवाज़ ट्रांसक्रिप्शन के लिए {provider} को भेजी जाती है। मलयालम और हिंदी की पहचान बेहतर होती है। शुरू में बंद रहता है और रीलोड करने पर फिर बंद हो जाता है। {provider} विफल हो तो लोकल स्पीच इस्तेमाल होती है और ट्रांसक्रिप्ट में यह दिखता है।", reviewed: false },
  "cloudSpeech.play.title": { text: "{provider} के साथ प्राकृतिक आवाज़", reviewed: false },
  "cloudSpeech.play.body": { text: "आयु जो बोलती है वह टेक्स्ट आवाज़ बनाने के लिए {provider} को भेजा जाता है। इंटरनेट चाहिए। शुरू में बंद रहता है और रीलोड करने पर फिर बंद हो जाता है। {provider} विफल हो तो लोकल स्पीच इस्तेमाल होती है और आवाज़ के लेबल में यह दिखता है।", reviewed: false },
  "cloudSpeech.key.label": { text: "आपकी Sarvam API कुंजी (वैकल्पिक)", reviewed: false },
  "cloudSpeech.key.clear": { text: "हटाएं", reviewed: false },
  "cloudSpeech.key.note": { text: "सिर्फ इस टैब की मेमोरी में रहती है। हर क्लाउड अनुरोध के साथ Sva के सर्वर को भेजी जाती है, जो उसे Sarvam को देता है और कभी सहेजता नहीं। न हो तो सर्वर की कुंजी, अगर है, इस्तेमाल होती है।", reviewed: false },
  "cloudSpeech.key.error": { text: "बिना लाइन ब्रेक के {max} तक सामान्य ASCII अक्षर इस्तेमाल करें।", reviewed: false },
};
