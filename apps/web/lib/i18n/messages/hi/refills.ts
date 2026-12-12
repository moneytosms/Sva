import type { FeatureCatalog } from "../../types";
import type { K } from "../en/refills";

export const hi: FeatureCatalog<K>["hi"] = {
  "refills.heading": { text: "हाथ में गोलियां", reviewed: true },
  "refills.empty": { text: "अभी दिखाने के लिए कोई दवा नहीं है।", reviewed: true },
  "refills.loadFailed": { text: "यह नहीं खुल सका। कृपया बाद में फिर कोशिश करें।", reviewed: true },
  "refills.notSet": { text: "नहीं भरा", reviewed: true },
  "refills.onHand": { text: "{count} बची हैं", reviewed: true },
  "refills.set": { text: "भरें", reviewed: true },
  "refills.update": { text: "अपडेट करें", reviewed: true },
  "refills.clear": { text: "हटाएं", reviewed: true },
  "refills.save": { text: "सहेजें", reviewed: true },
  "refills.cancel": { text: "रद्द करें", reviewed: true },
  "refills.inputLabel": { text: "आपके पास अभी कितनी {name} हैं?", reviewed: true },
  "refills.invalid": { text: "0 या उससे बड़ी संख्या लिखें।", reviewed: true },
  "refills.saveFailed": { text: "यह सहेजा नहीं जा सका। और कुछ नहीं बदला।", reviewed: true },
  "refills.nudgeTitle": { text: "कम हो रही हैं", reviewed: true },
  "refills.daysLeft": { one: "मौजूदा समय-सारणी पर लगभग {count} दिन बचे हैं।", other: "मौजूदा समय-सारणी पर लगभग {count} दिन बचे हैं।", reviewed: true },
  "refills.askRefill": { text: "फार्मेसी या डॉक्टर से रिफिल के बारे में पूछना याद रखें।", reviewed: true },
};
