import type { FeatureCatalog } from "../../types";
import type { K } from "../en/readings";

export const ml: FeatureCatalog<K>["ml"] = {
  "readings.title": { text: "റീഡിംഗുകൾ", reviewed: false },
  "readings.series.heading": { text: "{metric} ({unit})", reviewed: false },
  "readings.chart.label": { text: "{metric} ({unit}) യുടെ ലൈൻ ചാർട്ട്, {count} എൻട്രികൾ, പഴയത് മുതൽ പുതിയത് വരെ", reviewed: false },
  "readings.list.context": { text: "കുറിപ്പ്: {context}", reviewed: false },
  "readings.empty.heading": { text: "ഇതുവരെ റീഡിംഗുകളൊന്നുമില്ല", reviewed: false },
  "readings.empty.action": { text: "ഇന്നിലേക്ക് പോകുക", reviewed: false },
  "readings.logReading": { text: "റീഡിംഗ് രേഖപ്പെടുത്തുക", reviewed: false },
  "readings.loadError": { text: "നിങ്ങളുടെ റീഡിംഗുകൾ വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "readings.loading": { text: "നിങ്ങളുടെ റീഡിംഗുകൾ ലോഡ് ചെയ്യുന്നു...", reviewed: false },
  "readings.retry": { text: "വീണ്ടും ശ്രമിക്കുക", reviewed: false },
  "readings.metrics": { text: "ഒരു അളവ് തിരഞ്ഞെടുക്കുക", reviewed: false },
  "readings.showAll": { text: "എല്ലാം {count} കാണിക്കുക", reviewed: false },
  "readings.showFewer": { text: "കുറച്ച് കാണിക്കുക", reviewed: false },
};
