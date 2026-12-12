import type { FeatureCatalog } from "../../types";
import type { K } from "../en/voice";

export const hi: FeatureCatalog<K>["hi"] = {
  "voice.listening.label": { text: "सुन रहा हूँ", reviewed: true },
  "voice.listening.autoEnd": { text: "{elapsed} / {limit}. सुन रहा हूँ। जब आप रुकेंगे, मैं अपने आप बंद कर दूँगा।", reviewed: true },
  "voice.listening.manual": { text: "{elapsed} / {limit}. बोलना पूरा होने पर रुकें दबाएँ।", reviewed: true },
  "voice.settings.heading": { text: "Ayu से बात करना", reviewed: true },
  "voice.bargeIn.label": { text: "मुझे Ayu को बीच में रोकने दें", reviewed: true },
  "voice.bargeIn.note": { text: "हेडफ़ोन के साथ सबसे अच्छा चलता है। लाउडस्पीकर पर Ayu अपनी ही आवाज़ सुन सकती है। आप बोलेंगे तो Ayu रुककर सुनेगी। कुछ भी रिकॉर्ड या भेजा नहीं जाता।", reviewed: true },
  "voice.endSilence.legend": { text: "आपके चुप होने के बाद Ayu कितनी देर रुकती है", reviewed: true },
  "voice.endSilence.quick": { text: "जल्दी (0.7 सेकंड)", reviewed: true },
  "voice.endSilence.normal": { text: "सामान्य (0.9 सेकंड)", reviewed: true },
  "voice.endSilence.slow": { text: "धीमी (1.3 सेकंड)", reviewed: true },
  "voice.settings.saved": { text: "इस डिवाइस पर सहेजा गया।", reviewed: true },
  "voice.bargeIn.go": { text: "बोलिए, मैं सुन रही हूँ।", reviewed: true },
  "voice.bargeIn.selfTrigger": { text: "Ayu ने अपनी ही आवाज़ सुन ली, इसलिए बीच में रोकना अभी बंद है। रुकें दबाएँ, या हेडफ़ोन लगाएँ।", reviewed: true },
  "voice.bargeIn.micOn": { text: "माइक चालू है ताकि आप बीच में बोल सकें", reviewed: true },
};
