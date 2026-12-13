import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuSnooze";

export const hi: FeatureCatalog<K>["hi"] = {
  "ayuSnooze.title": { text: "रिमाइंडर स्नूज़ करें", reviewed: false },
  "ayuSnooze.none": { text: "अभी कोई रिमाइंडर देय नहीं है।", reviewed: false },
  "ayuSnooze.which": { text: "कौन सा रिमाइंडर?", reviewed: false },
  "ayuSnooze.time": { text: "नया रिमाइंडर समय {time}", reviewed: false },
  "ayuSnooze.set": { text: "{time} के लिए रिमाइंडर सेट किया।", reviewed: false },
  "ayuSnooze.off": { text: "सहेजा गया। सूचनाएँ बंद हैं, इसलिए Sva खुलने पर दिखेगा।", reviewed: false },
  "ayuSnooze.unknown": { text: "सहेजा गया। सूचनाएँ जाँच नहीं सके। रिमाइंडर के लिए Sva खोलें।", reviewed: false },
  "ayuSnooze.readError": { text: "रिमाइंडर नहीं पढ़ सके।", reviewed: false },
};
