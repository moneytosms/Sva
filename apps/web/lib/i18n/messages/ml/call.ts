import type { FeatureCatalog } from "../../types";
import type { K } from "../en/call";

// pending native review: empty text uses the English fallback.
export const ml: FeatureCatalog<K>["ml"] = {
  "call.confirmTitle": { text: "", reviewed: false },
  "call.confirmReadback": { text: "", reviewed: false },
  "call.confirmDelay": { text: "", reviewed: false },
  "call.confirmDelayValue": { text: "", reviewed: false },
  "call.scheduled": { text: "", reviewed: false },
  "call.calling": { text: "", reviewed: false },
  "call.answer": { text: "", reviewed: false },
  "call.decline": { text: "", reviewed: false },
  "call.taken": { text: "", reviewed: false },
  "call.snooze": { text: "", reviewed: false },
  "call.notReported": { text: "", reviewed: false },
  "call.line": { text: "", reviewed: false },
  "call.profile": { text: "", reviewed: false },
  "call.loading": { text: "", reviewed: false },
  "call.unavailable": { text: "", reviewed: false },
  "call.error": { text: "", reviewed: false },
  "call.back": { text: "", reviewed: false },
  "call.noSnooze": { text: "", reviewed: false },
};
