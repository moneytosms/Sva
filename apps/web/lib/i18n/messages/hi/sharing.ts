import type { FeatureCatalog } from "../../types";
import type { K } from "../en/sharing";

export const hi: FeatureCatalog<K>["hi"] = {
  "sharing.title": { text: "आपका परिवार क्या देखता है", reviewed: true },
  "sharing.intro": { text: "आपके देखभालकर्ता ठीक यही देख सकते हैं। Sva इसे अपने सर्वर पर भेजता है, जहाँ से आपके देखभालकर्ता इसे पढ़ते हैं।", reviewed: true },
  "sharing.selfReported": { text: "यहाँ सब कुछ आपने खुद दर्ज किया है। Sva दवा लेने का आकलन नहीं करता।", reviewed: true },
  "sharing.doses.heading": { text: "आज की दवाएँ", reviewed: true },
  "sharing.doses.empty": { text: "आज के लिए कोई दवा नहीं है।", reviewed: true },
  "sharing.status.upcoming": { text: "आने वाली", reviewed: true },
  "sharing.status.due": { text: "समय हो गया", reviewed: true },
  "sharing.followUp.heading": { text: "अगला फ़ॉलो-अप", reviewed: true },
  "sharing.followUp.none": { text: "कोई फ़ॉलो-अप तय नहीं है।", reviewed: true },
  "sharing.readings.heading": { text: "रीडिंग", reviewed: true },
  "sharing.readings.toggle": { text: "मेरी रीडिंग साझा करें", reviewed: true },
  "sharing.readings.off": { text: "रीडिंग साझा नहीं की जा रहीं।", reviewed: true },
  "sharing.readings.empty": { text: "साझा करने के लिए अभी कोई रीडिंग नहीं है।", reviewed: true },
  "sharing.never.heading": { text: "कभी साझा नहीं होता", reviewed: true },
  "sharing.never.text": { text: "परामर्श की रिकॉर्डिंग और ट्रांसक्रिप्ट, दस्तावेज़, लक्षण नोट और इतिहास।", reviewed: true },
  "sharing.lastSent": { text: "आखिरी बार भेजा गया {time}", reviewed: true },
  "sharing.notShared": { text: "अभी तक साझा नहीं किया गया", reviewed: true },
  "sharing.loadError": { text: "यह सारांश तैयार नहीं हो सका। फिर से कोशिश करें।", reviewed: true },
  "sharing.retry": { text: "फिर कोशिश करें", reviewed: true },
  "sharing.noProfile": { text: "देखने के लिए कि आपका परिवार क्या देखता है, एक प्रोफ़ाइल चुनें।", reviewed: true },
  "sharing.backToCircle": { text: "परिवार के घेरे पर वापस जाएँ", reviewed: true },
};
