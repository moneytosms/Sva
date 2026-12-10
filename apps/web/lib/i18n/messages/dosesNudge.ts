import type { FeatureCatalog } from "../types";

const en = {
  "dosesNudge.title": "Missed-dose nudges",
} as const;

type K = keyof typeof en;

export const dosesNudge: FeatureCatalog<K> = {
  en,
  ml: {
    "dosesNudge.title": { text: "മരുന്ന് വിട്ടുപോയതിനുള്ള ഓർമ്മപ്പെടുത്തലുകൾ", reviewed: false },
  },
  hi: {
    "dosesNudge.title": { text: "छूटी हुई खुराक की याद दिलाने वाले संदेश", reviewed: false },
  },
};
