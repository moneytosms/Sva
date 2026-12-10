import type { FeatureCatalog } from "../types";

const en = {
  "consultationFlow.title": "Consultation steps",
  "consultationFlow.capture.languagePrompt": "Choose the language spoken in this visit, and whether to keep the transcript on this device.",
  "consultationFlow.capture.retainExplain": "When this is on, the transcript stays on this device after you reload or leave the page, and it is not encrypted. When this is off, the transcript is not kept after you reload or leave the page.",
  "consultationFlow.capture.consentPrompt": "Ask everyone present. Start only when all of them agree to be recorded.",
  "consultationFlow.empty.profileBody": "Consultation notes are saved to the profile you choose, so pick one before you record.",
  "consultationFlow.empty.savedBody": "Record a visit or type a transcript to start one.",
} as const;

type K = keyof typeof en;

export const consultationFlow: FeatureCatalog<K> = {
  en,
  ml: {
    "consultationFlow.title": { text: "കൺസൾട്ടേഷൻ ഘട്ടങ്ങൾ", reviewed: false },
    "consultationFlow.capture.languagePrompt": { text: "ഈ സന്ദർശനത്തിൽ സംസാരിക്കുന്ന ഭാഷ തിരഞ്ഞെടുക്കുക, ട്രാൻസ്ക്രിപ്റ്റ് ഈ ഫോണിൽ സൂക്ഷിക്കണോ എന്നും തീരുമാനിക്കുക.", reviewed: false },
    "consultationFlow.capture.retainExplain": { text: "ഇത് ഓണാണെങ്കിൽ, പേജ് റീലോഡ് ചെയ്യുകയോ വിട്ടുപോകുകയോ ചെയ്ത ശേഷവും ട്രാൻസ്ക്രിപ്റ്റ് ഈ ഫോണിൽ തന്നെ ഉണ്ടാകും. ഇത് എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല. ഇത് ഓഫാണെങ്കിൽ, പേജ് റീലോഡ് ചെയ്യുകയോ വിട്ടുപോകുകയോ ചെയ്ത ശേഷം ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിക്കില്ല.", reviewed: false },
    "consultationFlow.capture.consentPrompt": { text: "ഇവിടെയുള്ള എല്ലാവരോടും ചോദിക്കുക. എല്ലാവരും റെക്കോർഡ് ചെയ്യാൻ സമ്മതിച്ചാൽ മാത്രം തുടങ്ങുക.", reviewed: false },
    "consultationFlow.empty.profileBody": { text: "കൺസൾട്ടേഷൻ കുറിപ്പുകൾ നിങ്ങൾ തിരഞ്ഞെടുക്കുന്ന പ്രൊഫൈലിലാണ് സേവ് ചെയ്യുന്നത്, അതിനാൽ റെക്കോർഡ് ചെയ്യുന്നതിന് മുമ്പ് ഒന്ന് തിരഞ്ഞെടുക്കുക.", reviewed: false },
    "consultationFlow.empty.savedBody": { text: "ഒരു സന്ദർശനം റെക്കോർഡ് ചെയ്യുകയോ ട്രാൻസ്ക്രിപ്റ്റ് ടൈപ്പ് ചെയ്യുകയോ ചെയ്യുക.", reviewed: false },
  },
  hi: {
    "consultationFlow.title": { text: "परामर्श के चरण", reviewed: false },
    "consultationFlow.capture.languagePrompt": { text: "इस परामर्श में बोली जाने वाली भाषा चुनें, और चुनें कि ट्रांसक्रिप्ट इस फ़ोन पर रखना है या नहीं।", reviewed: false },
    "consultationFlow.capture.retainExplain": { text: "जब यह चालू है, तो पेज रीलोड करने या छोड़ने के बाद भी ट्रांसक्रिप्ट इस फ़ोन पर रहता है, और यह एन्क्रिप्टेड नहीं है। जब यह बंद है, तो पेज रीलोड करने या छोड़ने के बाद ट्रांसक्रिप्ट नहीं रखा जाता।", reviewed: false },
    "consultationFlow.capture.consentPrompt": { text: "मौजूद सभी लोगों से पूछें। सभी के रिकॉर्ड होने के लिए सहमत होने पर ही शुरू करें।", reviewed: false },
    "consultationFlow.empty.profileBody": { text: "परामर्श के नोट आपके चुने हुए प्रोफ़ाइल में सेव होते हैं, इसलिए रिकॉर्ड करने से पहले एक प्रोफ़ाइल चुनें।", reviewed: false },
    "consultationFlow.empty.savedBody": { text: "रिकॉर्ड करें या ट्रांसक्रिप्ट टाइप करें, तो वह यहाँ दिखेगा।", reviewed: false },
  },
};
