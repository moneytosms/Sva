import type { FeatureCatalog } from "../types";

const en = {
  "cloudSpeech.title": "Cloud speech ({provider})",
  "cloudSpeech.provider.sarvam": "Sarvam AI",
  "cloudSpeech.provider.azure": "Microsoft Azure Speech",
  "cloudSpeech.place": "Processing place: {provider}, outside the Sva server. Sva's server only passes your request on and does not store it.",
  "cloudSpeech.record.title": "Use {provider} for transcription",
  "cloudSpeech.record.body": "Sends your recorded audio to {provider} for transcription. Better Malayalam and Hindi recognition. Off by default and turns off again when you reload. If {provider} fails, local speech is used and the transcript says so.",
  "cloudSpeech.play.title": "Natural playback with {provider}",
  "cloudSpeech.play.body": "Sends the text Ayu speaks to {provider} to generate the voice. Needs internet. Off by default and turns off again when you reload. If {provider} fails, local speech is used and the voice label says so.",
  "cloudSpeech.key.label": "Your Sarvam API key (optional)",
  "cloudSpeech.key.clear": "Clear",
  "cloudSpeech.key.note": "Kept only in this tab's memory. Sent with each cloud request to Sva's server, which passes it to Sarvam and never stores it. Without it, the server's key is used if it has one.",
  "cloudSpeech.key.error": "Use up to {max} plain ASCII characters, without line breaks.",
} as const;

type K = keyof typeof en;

export const cloudSpeech: FeatureCatalog<K> = {
  en,
  ml: {
    "cloudSpeech.title": { text: "ക്ലൗഡ് സംസാരം ({provider})", reviewed: false },
    "cloudSpeech.provider.sarvam": { text: "Sarvam AI", reviewed: false },
    "cloudSpeech.provider.azure": { text: "Microsoft Azure Speech", reviewed: false },
    "cloudSpeech.place": { text: "പ്രോസസ്സിംഗ് സ്ഥലം: {provider}, Sva സെർവറിന് പുറത്ത്. Sva സെർവർ നിങ്ങളുടെ അഭ്യർത്ഥന കൈമാറുക മാത്രം ചെയ്യുന്നു, സൂക്ഷിക്കുന്നില്ല.", reviewed: false },
    "cloudSpeech.record.title": { text: "ട്രാൻസ്ക്രിപ്ഷനായി {provider} ഉപയോഗിക്കുക", reviewed: false },
    "cloudSpeech.record.body": { text: "നിങ്ങൾ റെക്കോർഡ് ചെയ്ത ഓഡിയോ ട്രാൻസ്ക്രിപ്ഷനായി {provider}-ലേക്ക് അയയ്ക്കുന്നു. മലയാളവും ഹിന്ദിയും നന്നായി തിരിച്ചറിയും. ആദ്യം ഓഫ് ആയിരിക്കും, റീലോഡ് ചെയ്യുമ്പോൾ വീണ്ടും ഓഫ് ആകും. {provider} പരാജയപ്പെട്ടാൽ ലോക്കൽ സംസാരം ഉപയോഗിക്കും, ട്രാൻസ്ക്രിപ്റ്റിൽ അത് കാണിക്കും.", reviewed: false },
    "cloudSpeech.play.title": { text: "{provider} ഉപയോഗിച്ച് സ്വാഭാവിക ശബ്ദം", reviewed: false },
    "cloudSpeech.play.body": { text: "ആയു പറയുന്ന വാചകം ശബ്ദമാക്കാൻ {provider}-ലേക്ക് അയയ്ക്കുന്നു. ഇന്റർനെറ്റ് വേണം. ആദ്യം ഓഫ് ആയിരിക്കും, റീലോഡ് ചെയ്യുമ്പോൾ വീണ്ടും ഓഫ് ആകും. {provider} പരാജയപ്പെട്ടാൽ ലോക്കൽ സംസാരം ഉപയോഗിക്കും, ശബ്ദ ലേബലിൽ അത് കാണിക്കും.", reviewed: false },
    "cloudSpeech.key.label": { text: "നിങ്ങളുടെ Sarvam API കീ (ഓപ്ഷണൽ)", reviewed: false },
    "cloudSpeech.key.clear": { text: "മായ്ക്കുക", reviewed: false },
    "cloudSpeech.key.note": { text: "ഈ ടാബിന്റെ മെമ്മറിയിൽ മാത്രം സൂക്ഷിക്കുന്നു. ഓരോ ക്ലൗഡ് അഭ്യർത്ഥനയോടും Sva സെർവറിലേക്ക് അയയ്ക്കുന്നു, അത് Sarvam-ന് കൈമാറുകയും ഒരിക്കലും സൂക്ഷിക്കുകയും ചെയ്യുന്നില്ല. ഇല്ലെങ്കിൽ സെർവറിന്റെ കീ ഉണ്ടെങ്കിൽ അത് ഉപയോഗിക്കും.", reviewed: false },
    "cloudSpeech.key.error": { text: "ലൈൻ ബ്രേക്ക് ഇല്ലാതെ {max} സാധാരണ ASCII അക്ഷരങ്ങൾ വരെ ഉപയോഗിക്കുക.", reviewed: false },
  },
  hi: {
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
  },
};
