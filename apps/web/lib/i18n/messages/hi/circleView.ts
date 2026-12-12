import type { FeatureCatalog } from "../../types";
import type { K } from "../en/circleView";

export const hi: FeatureCatalog<K>["hi"] = {
  "circleView.title": { text: "वे लोग जिनकी आप देखभाल करते हैं", reviewed: true },
  "circleView.count": { text: "आज {total} में से {taken} लेने की रिपोर्ट मिली", reviewed: true },
  "circleView.updated": { text: "{ago} अपडेट किया गया", reviewed: true },
  "circleView.noUpdate": { text: "अभी तक कोई अपडेट नहीं", reviewed: true },
  "circleView.stale": { text: "पुरानी जानकारी हो सकती है", reviewed: true },
  "circleView.dotNotReported": { text: "रिपोर्ट नहीं की गई", reviewed: true },
  "circleView.dotSos": { text: "SOS सक्रिय", reviewed: true },
  "circleView.refreshFailed": { text: "रिफ़्रेश नहीं हो सका", reviewed: true },
  "circleView.noAccess": { text: "अब आपकी पहुँच नहीं है", reviewed: true },
  "circleView.goToday": { text: "आज पर वापस जाएँ", reviewed: true },
  "circleView.loadError": { text: "यह सारांश लोड नहीं हो सका। बाद में फिर कोशिश करें।", reviewed: true },
  "circleView.noSummary": { text: "अभी तक कुछ साझा नहीं किया गया है", reviewed: true },
  "circleView.noDoses": { text: "आज के लिए कोई खुराक साझा नहीं की गई", reviewed: true },
  "circleView.doses": { text: "आज की खुराकें", reviewed: true },
  "circleView.nextFollowUp": { text: "अगला फ़ॉलो-अप", reviewed: true },
  "circleView.followUp": { text: "{date}, {time}", reviewed: true },
  "circleView.readings": { text: "रीडिंग", reviewed: true },
  "circleView.fromPhone": { text: "{name} के फ़ोन से। खुद दर्ज की गई जानकारी, डॉक्टर ने जाँची नहीं है।", reviewed: true },
  "circleView.loading": { text: "लोड हो रहा है...", reviewed: true },
  "circleView.pageTitle": { text: "देखभाल सारांश", reviewed: true },
};
