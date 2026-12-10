import type { FeatureCatalog } from "../types";

const en = {
  "voice.listening.label": "Listening",
  "voice.listening.autoEnd": "{elapsed} of {limit}. Listening. I will stop when you pause.",
  "voice.listening.manual": "{elapsed} of {limit}. Press Stop when you have finished.",
  "voice.settings.heading": "Talking with Ayu",
  "voice.bargeIn.label": "Let me interrupt Ayu",
  "voice.bargeIn.note": "Works best with headphones. On a loudspeaker Ayu may hear herself. Ayu stops and listens when you speak. Nothing is recorded or sent.",
  "voice.endSilence.legend": "How long Ayu waits after you stop talking",
  "voice.endSilence.quick": "Quick (0.7 s)",
  "voice.endSilence.normal": "Normal (0.9 s)",
  "voice.endSilence.slow": "Slow (1.3 s)",
  "voice.settings.saved": "Saved on this device.",
  "voice.bargeIn.go": "Go ahead, I am listening.",
  "voice.bargeIn.selfTrigger": "Ayu heard herself, so interrupting is off for now. Tap Stop speaking, or use headphones.",
  "voice.bargeIn.micOn": "Mic is on so you can interrupt",
} as const;

type K = keyof typeof en;

export const voice: FeatureCatalog<K> = {
  en,
  ml: {
    "voice.listening.label": { text: "കേൾക്കുന്നു", reviewed: false },
    "voice.listening.autoEnd": { text: "{elapsed} / {limit}. കേൾക്കുന്നു. നിങ്ങൾ നിർത്തുമ്പോൾ ഞാൻ സ്വയം നിർത്തും.", reviewed: false },
    "voice.listening.manual": { text: "{elapsed} / {limit}. സംസാരിച്ചു കഴിഞ്ഞാൽ നിർത്തുക അമർത്തുക.", reviewed: false },
    "voice.settings.heading": { text: "Ayu-യുമായി സംസാരിക്കുമ്പോൾ", reviewed: false },
    "voice.bargeIn.label": { text: "Ayu സംസാരിക്കുമ്പോൾ ഇടയിൽ കയറാൻ അനുവദിക്കുക", reviewed: false },
    "voice.bargeIn.note": { text: "ഹെഡ്ഫോൺ ഉപയോഗിച്ചാൽ ഏറ്റവും നന്നായി പ്രവർത്തിക്കും. ലൗഡ്സ്പീക്കറിൽ Ayu സ്വന്തം ശബ്ദം കേട്ടേക്കാം. നിങ്ങൾ സംസാരിച്ചാൽ Ayu നിർത്തി കേൾക്കും. ഒന്നും റെക്കോർഡ് ചെയ്യുകയോ അയയ്ക്കുകയോ ചെയ്യില്ല.", reviewed: false },
    "voice.endSilence.legend": { text: "നിങ്ങൾ സംസാരം നിർത്തിയ ശേഷം Ayu എത്ര നേരം കാത്തിരിക്കും", reviewed: false },
    "voice.endSilence.quick": { text: "വേഗത്തിൽ (0.7 സെ.)", reviewed: false },
    "voice.endSilence.normal": { text: "സാധാരണ (0.9 സെ.)", reviewed: false },
    "voice.endSilence.slow": { text: "പതുക്കെ (1.3 സെ.)", reviewed: false },
    "voice.settings.saved": { text: "ഈ ഉപകരണത്തിൽ സേവ് ചെയ്തു.", reviewed: false },
    "voice.bargeIn.go": { text: "പറഞ്ഞോളൂ, ഞാൻ കേൾക്കുന്നു.", reviewed: false },
    "voice.bargeIn.selfTrigger": { text: "Ayu സ്വന്തം ശബ്ദം കേട്ടു, അതിനാൽ ഇടയിൽ കയറൽ തൽക്കാലം ഓഫ് ആണ്. നിർത്തുക അമർത്തുക, അല്ലെങ്കിൽ ഹെഡ്ഫോൺ ഉപയോഗിക്കുക.", reviewed: false },
    "voice.bargeIn.micOn": { text: "ഇടയിൽ സംസാരിക്കാൻ മൈക്ക് ഓണാണ്", reviewed: false },
  },
  hi: {
    "voice.listening.label": { text: "सुन रहा हूँ", reviewed: false },
    "voice.listening.autoEnd": { text: "{elapsed} / {limit}. सुन रहा हूँ। जब आप रुकेंगे, मैं अपने आप बंद कर दूँगा।", reviewed: false },
    "voice.listening.manual": { text: "{elapsed} / {limit}. बोलना पूरा होने पर रुकें दबाएँ।", reviewed: false },
    "voice.settings.heading": { text: "Ayu से बात करना", reviewed: false },
    "voice.bargeIn.label": { text: "मुझे Ayu को बीच में रोकने दें", reviewed: false },
    "voice.bargeIn.note": { text: "हेडफ़ोन के साथ सबसे अच्छा चलता है। लाउडस्पीकर पर Ayu अपनी ही आवाज़ सुन सकती है। आप बोलेंगे तो Ayu रुककर सुनेगी। कुछ भी रिकॉर्ड या भेजा नहीं जाता।", reviewed: false },
    "voice.endSilence.legend": { text: "आपके चुप होने के बाद Ayu कितनी देर रुकती है", reviewed: false },
    "voice.endSilence.quick": { text: "जल्दी (0.7 सेकंड)", reviewed: false },
    "voice.endSilence.normal": { text: "सामान्य (0.9 सेकंड)", reviewed: false },
    "voice.endSilence.slow": { text: "धीमी (1.3 सेकंड)", reviewed: false },
    "voice.settings.saved": { text: "इस डिवाइस पर सहेजा गया।", reviewed: false },
    "voice.bargeIn.go": { text: "बोलिए, मैं सुन रही हूँ।", reviewed: false },
    "voice.bargeIn.selfTrigger": { text: "Ayu ने अपनी ही आवाज़ सुन ली, इसलिए बीच में रोकना अभी बंद है। रुकें दबाएँ, या हेडफ़ोन लगाएँ।", reviewed: false },
    "voice.bargeIn.micOn": { text: "माइक चालू है ताकि आप बीच में बोल सकें", reviewed: false },
  },
};
