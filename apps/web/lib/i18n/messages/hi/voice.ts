import type { FeatureCatalog } from "../../types";
import type { K } from "../en/voice";

export const hi: FeatureCatalog<K>["hi"] = {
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
};
