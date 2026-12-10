import type { FeatureCatalog } from "../../types";
import type { K } from "../en/circleView";

export const hi: FeatureCatalog<K>["hi"] = {
  "circleView.title": { text: "वे लोग जिनकी आप देखभाल करते हैं", reviewed: false },
  "circleView.count": { text: "आज {total} में से {taken} लेने की रिपोर्ट मिली", reviewed: false },
  "circleView.updated": { text: "{ago} अपडेट किया गया", reviewed: false },
  "circleView.noUpdate": { text: "अभी तक कोई अपडेट नहीं", reviewed: false },
  "circleView.stale": { text: "पुरानी जानकारी हो सकती है", reviewed: false },
  "circleView.dotNotReported": { text: "दर्ज नहीं है", reviewed: false },
  "circleView.dotSos": { text: "SOS सक्रिय", reviewed: false },
  "circleView.refreshFailed": { text: "रिफ़्रेश नहीं हो सका", reviewed: false },
  "circleView.noAccess": { text: "अब आपकी पहुँच नहीं है", reviewed: false },
  "circleView.goToday": { text: "आज पर वापस जाएँ", reviewed: false },
  "circleView.loadError": { text: "यह सारांश लोड नहीं हो सका। बाद में फिर कोशिश करें।", reviewed: false },
  "circleView.noSummary": { text: "अभी तक कुछ साझा नहीं किया गया है", reviewed: false },
  "circleView.noDoses": { text: "आज के लिए कोई खुराक साझा नहीं की गई", reviewed: false },
  "circleView.doses": { text: "आज की खुराकें", reviewed: false },
  "circleView.nextFollowUp": { text: "अगला फ़ॉलो-अप", reviewed: false },
  "circleView.followUp": { text: "{date}, {time}", reviewed: false },
  "circleView.readings": { text: "रीडिंग", reviewed: false },
  "circleView.fromPhone": { text: "{name} के फ़ोन से। खुद दर्ज की गई जानकारी, डॉक्टर ने जाँची नहीं है।", reviewed: false },
  "circleView.loading": { text: "लोड हो रहा है...", reviewed: false },
  "circleView.pageTitle": { text: "देखभाल सारांश", reviewed: false },
};
