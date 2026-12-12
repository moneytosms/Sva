import type { FeatureCatalog } from "../../types";
import type { K } from "../en/adherence";

export const hi: FeatureCatalog<K>["hi"] = {
  "adherence.heading": { text: "पिछले 14 दिन", reviewed: true },
  "adherence.taken": { text: "दर्ज के अनुसार ली गई", reviewed: true },
  "adherence.skipped": { text: "दर्ज के अनुसार छोड़ी गई", reviewed: true },
  "adherence.notReported": { text: "रिपोर्ट नहीं की गई", reviewed: true },
  "adherence.notReportedYet": { text: "अभी तक दर्ज नहीं", reviewed: true },
  "adherence.cellLabel": { text: "{date}: {state}", reviewed: true },
  "adherence.planChanged": { text: "{date} को योजना बदली गई", reviewed: true },
  "adherence.noPlan": { text: "अभी कोई दवा नहीं है।", reviewed: true },
};
