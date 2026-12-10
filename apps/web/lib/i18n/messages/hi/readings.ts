import type { FeatureCatalog } from "../../types";
import type { K } from "../en/readings";

export const hi: FeatureCatalog<K>["hi"] = {
  "readings.title": { text: "रीडिंग", reviewed: false },
  "readings.series.heading": { text: "{metric} ({unit})", reviewed: false },
  "readings.chart.label": { text: "{metric} ({unit}) का लाइन चार्ट, {count} प्रविष्टियाँ, पुरानी से नई तक", reviewed: false },
  "readings.list.context": { text: "नोट: {context}", reviewed: false },
  "readings.empty.heading": { text: "अभी तक कोई रीडिंग नहीं है", reviewed: false },
  "readings.empty.action": { text: "आज पर जाएँ", reviewed: false },
  "readings.logReading": { text: "रीडिंग दर्ज करें", reviewed: false },
  "readings.loadError": { text: "आपकी रीडिंग नहीं पढ़ी जा सकी। फिर से कोशिश करें।", reviewed: false },
  "readings.loading": { text: "आपकी रीडिंग लोड हो रही हैं...", reviewed: false },
  "readings.retry": { text: "फिर से कोशिश करें", reviewed: false },
  "readings.metrics": { text: "कोई माप चुनें", reviewed: false },
  "readings.showAll": { text: "सभी {count} दिखाएँ", reviewed: false },
  "readings.showFewer": { text: "कम दिखाएँ", reviewed: false },
};
