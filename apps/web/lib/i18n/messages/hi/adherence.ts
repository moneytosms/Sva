import type { FeatureCatalog } from "../../types";
import type { K } from "../en/adherence";

export const hi: FeatureCatalog<K>["hi"] = {
  "adherence.heading": { text: "पिछले 14 दिन", reviewed: false },
  "adherence.taken": { text: "दर्ज के अनुसार ली गई", reviewed: false },
  "adherence.skipped": { text: "दर्ज के अनुसार छोड़ी गई", reviewed: false },
  "adherence.notReported": { text: "दर्ज नहीं", reviewed: false },
  "adherence.notReportedYet": { text: "अभी तक दर्ज नहीं", reviewed: false },
  "adherence.cellLabel": { text: "{date}: {state}", reviewed: false },
  "adherence.planChanged": { text: "{date} को योजना बदली गई", reviewed: false },
  "adherence.noPlan": { text: "अभी कोई दवा नहीं है।", reviewed: false },
};
