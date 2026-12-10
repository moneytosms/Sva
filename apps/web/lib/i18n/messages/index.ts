import type { FeatureCatalog } from "../types";
import { checklists } from "./checklists";
import { places } from "./places";
import { ocrExternal } from "./ocrExternal";
import { bills } from "./bills";
import { docProposals } from "./docProposals";
import { ocr } from "./ocr";
import { documents } from "./documents";
import { inbox } from "./inbox";
import { cloudSpeech } from "./cloudSpeech";
import { account } from "./account";
import { ayuHelp } from "./ayu-help";
import { circle } from "./circle";
import { circleView } from "./circleView";
import { consultation } from "./consultation";
import { consultationFlow } from "./consultation-flow";
import { dosesNudge } from "./dosesNudge";
import { language } from "./language";
import { adherence } from "./adherence";
import { readings } from "./readings";
import { receipt } from "./receipt";
import { refills } from "./refills";
import { reminders } from "./reminders";
import { sharing } from "./sharing";
import { shell } from "./shell";
import { today } from "./today";
import { ux } from "./ux";
import { visit } from "./visit";
import { voice } from "./voice";

// Register each feature catalog here; feature keys are prefixed with the feature name so spreads never collide.
const CATALOGS = [
  shell,
  language,
  account,
  consultation,
  receipt,
  today,
  visit,
  readings,
  adherence,
  ux,
  circle,
  sharing,
  circleView,
  consultationFlow,
  dosesNudge,
  voice,
  ayuHelp,
  refills,
  cloudSpeech,
  reminders,
  inbox,
  documents,
  bills,
  docProposals,
  ocr,
  ocrExternal,
  checklists,
  places,
] as const;

type Keys<C> = C extends FeatureCatalog<infer K> ? K : never;
export type MessageKey = Keys<(typeof CATALOGS)[number]>;

export const MESSAGES: FeatureCatalog<MessageKey> = {
  en: Object.assign({}, ...CATALOGS.map((c) => c.en)),
  ml: Object.assign({}, ...CATALOGS.map((c) => c.ml)),
  hi: Object.assign({}, ...CATALOGS.map((c) => c.hi)),
};
