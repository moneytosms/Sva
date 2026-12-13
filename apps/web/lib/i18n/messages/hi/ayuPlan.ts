import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuPlan";

export const hi: FeatureCatalog<K>["hi"] = {
  "ayuPlan.title": { text: "आपकी सक्रिय देखभाल योजना", reviewed: false },
  "ayuPlan.empty": { text: "कोई सक्रिय निर्देश नहीं। पुष्टि किए गए निर्देश यहाँ दिखेंगे।", reviewed: false },
  "ayuPlan.verified": { text: "{date} को पुष्टि की गई", reviewed: false },
  "ayuPlan.source": { text: "{date} के परामर्श से", reviewed: false },
  "ayuPlan.unknown": { text: "परामर्श की तारीख दर्ज नहीं है", reviewed: false },
  "ayuPlan.error": { text: "योजना नहीं पढ़ सके।", reviewed: false },
};
