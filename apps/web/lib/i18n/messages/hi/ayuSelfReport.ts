import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuSelfReport";

export const hi: FeatureCatalog<K>["hi"] = {
  "ayuSelfReport.title": { text: "अपनी जानकारी की पुष्टि करें", reviewed: false },
  "ayuSelfReport.none": { text: "कोई खुराक नहीं मिली। दर्ज करने के लिए आज खोलें।", reviewed: false },
  "ayuSelfReport.which": { text: "कौन सी खुराक?", reviewed: false },
  "ayuSelfReport.took": { text: "आपने कहा: लिया", reviewed: false },
  "ayuSelfReport.skipped": { text: "आपने कहा: छोड़ दिया", reviewed: false },
  "ayuSelfReport.label": { text: "स्वयं दर्ज किया", reviewed: false },
  "ayuSelfReport.already": { text: "पहले से दर्ज: {status}।", reviewed: false },
  "ayuSelfReport.readError": { text: "खुराक नहीं पढ़ सके।", reviewed: false },
};
