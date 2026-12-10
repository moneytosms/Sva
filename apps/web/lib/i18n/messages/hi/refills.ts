import type { FeatureCatalog } from "../../types";
import type { K } from "../en/refills";

export const hi: FeatureCatalog<K>["hi"] = {
  "refills.heading": { text: "हाथ में गोलियां", reviewed: false },
  "refills.empty": { text: "अभी दिखाने के लिए कोई दवा नहीं है।", reviewed: false },
  "refills.loadFailed": { text: "यह नहीं खुल सका। कृपया बाद में फिर कोशिश करें।", reviewed: false },
  "refills.notSet": { text: "नहीं भरा", reviewed: false },
  "refills.onHand": { text: "{count} बची हैं", reviewed: false },
  "refills.set": { text: "भरें", reviewed: false },
  "refills.update": { text: "अपडेट करें", reviewed: false },
  "refills.clear": { text: "हटाएं", reviewed: false },
  "refills.save": { text: "सहेजें", reviewed: false },
  "refills.cancel": { text: "रद्द करें", reviewed: false },
  "refills.inputLabel": { text: "आपके पास अभी कितनी {name} हैं?", reviewed: false },
  "refills.invalid": { text: "0 या उससे बड़ी संख्या लिखें।", reviewed: false },
  "refills.saveFailed": { text: "यह सहेजा नहीं जा सका। और कुछ नहीं बदला।", reviewed: false },
  "refills.nudgeTitle": { text: "कम हो रही हैं", reviewed: false },
  "refills.daysLeft": { one: "मौजूदा समय-सारणी पर लगभग {count} दिन बचे हैं।", other: "मौजूदा समय-सारणी पर लगभग {count} दिन बचे हैं।", reviewed: false },
  "refills.askRefill": { text: "फार्मेसी या डॉक्टर से रिफिल के बारे में पूछना याद रखें।", reviewed: false },
};
