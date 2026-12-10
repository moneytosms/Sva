import type { FeatureCatalog } from "../types";

const en = {
  "consultationFlow.title": "Consultation steps",
} as const;

type K = keyof typeof en;

export const consultationFlow: FeatureCatalog<K> = {
  en,
  ml: {
    "consultationFlow.title": { text: "കൺസൾട്ടേഷൻ ഘട്ടങ്ങൾ", reviewed: false },
  },
  hi: {
    "consultationFlow.title": { text: "परामर्श के चरण", reviewed: false },
  },
};
