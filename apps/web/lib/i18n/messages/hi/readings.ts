import type { FeatureCatalog } from "../../types";
import type { K } from "../en/readings";

export const hi: FeatureCatalog<K>["hi"] = {
  "readings.title": { text: "रीडिंग", reviewed: true },
  "readings.series.heading": { text: "{metric} ({unit})", reviewed: true },
  "readings.chart.label": { text: "{metric} ({unit}) का लाइन चार्ट, {count} प्रविष्टियाँ, पुरानी से नई तक", reviewed: true },
  "readings.list.context": { text: "नोट: {context}", reviewed: true },
  "readings.empty.heading": { text: "अभी तक कोई रीडिंग नहीं है", reviewed: true },
  "readings.empty.action": { text: "आज पर जाएँ", reviewed: true },
  "readings.logReading": { text: "रीडिंग दर्ज करें", reviewed: true },
  "readings.loadError": { text: "आपकी रीडिंग नहीं पढ़ी जा सकी। फिर से कोशिश करें।", reviewed: true },
  "readings.loading": { text: "आपकी रीडिंग लोड हो रही हैं...", reviewed: true },
  "readings.retry": { text: "फिर कोशिश करें", reviewed: true },
  "readings.metrics": { text: "कोई माप चुनें", reviewed: true },
  "readings.showAll": { text: "सभी {count} दिखाएँ", reviewed: true },
  "readings.showFewer": { text: "कम दिखाएँ", reviewed: true },
};
