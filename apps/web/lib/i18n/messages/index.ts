import type { call } from "./call";
import { en as callEn } from "./en/call";
import type { agentExtra } from "./agentExtra";
import { en as agentExtraEn } from "./en/agentExtra";
import type { FeatureCatalog } from "../types";
import type { guidesAsk } from "./guidesAsk";
import { en as guidesAskEn } from "./en/guidesAsk";
import type { schemes } from "./schemes";
import { en as schemesEn } from "./en/schemes";
import type { civic } from "./civic";
import { en as civicEn } from "./en/civic";
import type { checklists } from "./checklists";
import { en as checklistsEn } from "./en/checklists";
import type { places } from "./places";
import { en as placesEn } from "./en/places";
import type { blood } from "./blood";
import type { bloodRequest } from "./bloodRequest";
import { en as bloodRequestEn } from "./en/bloodRequest";
import type { bloodCompose } from "./bloodCompose";
import { en as bloodComposeEn } from "./en/bloodCompose";
import { en as donorEn } from "./en/donor";
import type { donor } from "./donor";
import { en as bloodEn } from "./en/blood";
import type { ocrExternal } from "./ocrExternal";
import { en as ocrExternalEn } from "./en/ocrExternal";
import type { bills } from "./bills";
import { en as billsEn } from "./en/bills";
import type { docProposals } from "./docProposals";
import { en as docProposalsEn } from "./en/docProposals";
import type { ocr } from "./ocr";
import { en as ocrEn } from "./en/ocr";
import type { documents } from "./documents";
import { en as documentsEn } from "./en/documents";
import type { inbox } from "./inbox";
import { en as inboxEn } from "./en/inbox";
import type { cloudSpeech } from "./cloudSpeech";
import { en as cloudSpeechEn } from "./en/cloudSpeech";
import type { account } from "./account";
import { en as accountEn } from "./en/account";
import type { ayuHelp } from "./ayu-help";
import { en as ayuHelpEn } from "./en/ayu-help";
import type { circle } from "./circle";
import { en as circleEn } from "./en/circle";
import type { circleView } from "./circleView";
import { en as circleViewEn } from "./en/circleView";
import type { consultation } from "./consultation";
import { en as consultationEn } from "./en/consultation";
import type { consultationFlow } from "./consultation-flow";
import { en as consultationFlowEn } from "./en/consultation-flow";
import type { dosesNudge } from "./dosesNudge";
import { en as dosesNudgeEn } from "./en/dosesNudge";
import type { language } from "./language";
import { en as languageEn } from "./en/language";
import type { adherence } from "./adherence";
import { en as adherenceEn } from "./en/adherence";
import type { readings } from "./readings";
import { en as readingsEn } from "./en/readings";
import type { receipt } from "./receipt";
import { en as receiptEn } from "./en/receipt";
import type { refills } from "./refills";
import { en as refillsEn } from "./en/refills";
import type { reminders } from "./reminders";
import { en as remindersEn } from "./en/reminders";
import type { sharing } from "./sharing";
import { en as sharingEn } from "./en/sharing";
import type { shell } from "./shell";
import { en as shellEn } from "./en/shell";
import type { today } from "./today";
import { en as todayEn } from "./en/today";
import type { ux } from "./ux";
import { en as uxEn } from "./en/ux";
import type { visit } from "./visit";
import { en as visitEn } from "./en/visit";
import type { voice } from "./voice";
import { en as voiceEn } from "./en/voice";
import type { ayu } from "./ayu";
import { en as ayuEn } from "./en/ayu";
import type { ayuAnswer } from "./ayuAnswer";
import { en as ayuAnswerEn } from "./en/ayuAnswer";
import type { ayuPanel } from "./ayuPanel";
import { en as ayuPanelEn } from "./en/ayuPanel";
import type { summary } from "./summary";
import { en as summaryEn } from "./en/summary";
import type { dataControls } from "./dataControls";
import { en as dataControlsEn } from "./en/dataControls";
import type { settings } from "./settings";
import { en as settingsEn } from "./en/settings";
import type { sos } from "./sos";
import type { firstAid } from "./firstAid";
import { en as sosEn } from "./en/sos";
import { en as firstAidEn } from "./en/firstAid";
import type { telegram } from "./telegram";
import { en as telegramEn } from "./en/telegram";
import type { notifications } from "./notifications";
import { en as notificationsEn } from "./en/notifications";
import type { admin } from "./admin";
import { en as adminEn } from "./en/admin";
import type { onboarding } from "./onboarding";
import { en as onboardingEn } from "./en/onboarding";
import type { uxPages } from "./ux-pages";
import { en as uxPagesEn } from "./en/ux-pages";

import type { showcase } from "./showcase";
import type { walkthrough } from "./walkthrough";
import { en as showcaseEn } from "./en/showcase";
import { en as walkthroughEn } from "./en/walkthrough";

import type { processing } from "./processing";
import { en as processingEn } from "./en/processing";
import type { ayuPlan } from "./ayuPlan";
import { en as ayuPlanEn } from "./en/ayuPlan";
import type { ayuVisitPrep } from "./ayuVisitPrep";
import { en as ayuVisitPrepEn } from "./en/ayuVisitPrep";
import type { ayuSnooze } from "./ayuSnooze";
import { en as ayuSnoozeEn } from "./en/ayuSnooze";
import type { ayuSelfReport } from "./ayuSelfReport";
import { en as ayuSelfReportEn } from "./en/ayuSelfReport";
import type { ayuCircle } from "./ayuCircle";
import { en as ayuCircleEn } from "./en/ayuCircle";
import type { placesPharmacy } from "./placesPharmacy";
import { en as placesPharmacyEn } from "./en/placesPharmacy";
import type { placesBlood } from "./placesBlood";
import { en as placesBloodEn } from "./en/placesBlood";
import type { placesLab } from "./placesLab";
import { en as placesLabEn } from "./en/placesLab";
import type { placesLive } from "./placesLive";
import type { placesToilet } from "./placesToilet";
import type { agent } from "./agent";
import { en as agentEn } from "./en/agent";
import { en as placesLiveEn } from "./en/placesLive";
import { en as placesToiletEn } from "./en/placesToilet";

import type { voiceMode } from "./voiceMode";
import { en as voiceModeEn } from "./en/voiceMode";
import type { autofillReview } from "./autofillReview";
import { en as autofillReviewEn } from "./en/autofillReview";

import type { speakers } from "./speakers";
import { en as speakersEn } from "./en/speakers";

// Register each feature catalog here; feature keys are prefixed with the feature name so spreads never collide.
type Catalogs = readonly [
  typeof call,
  typeof agentExtra,
  typeof shell,
  typeof language,
  typeof account,
  typeof consultation,
  typeof receipt,
  typeof today,
  typeof visit,
  typeof readings,
  typeof adherence,
  typeof ux,
  typeof circle,
  typeof sharing,
  typeof circleView,
  typeof consultationFlow,
  typeof dosesNudge,
  typeof voice,
  typeof ayuHelp,
  typeof refills,
  typeof cloudSpeech,
  typeof reminders,
  typeof inbox,
  typeof documents,
  typeof bills,
  typeof docProposals,
  typeof ocr,
  typeof ocrExternal,
  typeof checklists,
  typeof places,
  typeof civic,
  typeof schemes,
  typeof guidesAsk,
  typeof blood,
  typeof bloodCompose,
  typeof bloodRequest,
  typeof donor,
  typeof ayu,
  typeof ayuAnswer,
  typeof ayuPanel,
  typeof summary,
  typeof dataControls,
  typeof settings,
  typeof uxPages,
  typeof sos,
  typeof firstAid,
  typeof notifications,
  typeof telegram,
  typeof admin,
  typeof onboarding,
  typeof showcase,
  typeof walkthrough,
  typeof processing,
  typeof ayuPlan,
  typeof ayuVisitPrep,
  typeof ayuSnooze,
  typeof ayuSelfReport,
  typeof ayuCircle,
  typeof placesPharmacy,
  typeof placesBlood,
  typeof placesLab,
  typeof placesLive,
  typeof placesToilet,
  typeof agent,
  typeof voiceMode,
  typeof speakers,
  typeof autofillReview,
];

type Keys<C> = C extends FeatureCatalog<infer K> ? K : never;
export type MessageKey = Keys<Catalogs[number]>;


// Only English ships in the shell bundle; ml and hi load on demand (lib/i18n/locales.ts). The full three-locale MESSAGES lives in lib/i18n/all.ts for tests only.
export const MESSAGES_EN: FeatureCatalog<MessageKey>["en"] = Object.assign({}, callEn, agentExtraEn, shellEn, languageEn, accountEn, consultationEn, receiptEn, todayEn, visitEn, readingsEn, adherenceEn, uxEn, circleEn, sharingEn, circleViewEn, consultationFlowEn, dosesNudgeEn, voiceEn, ayuHelpEn, refillsEn, cloudSpeechEn, remindersEn, inboxEn, documentsEn, billsEn, docProposalsEn, ocrEn, ocrExternalEn, checklistsEn, placesEn, civicEn, schemesEn, guidesAskEn, bloodEn, bloodComposeEn, bloodRequestEn, donorEn, sosEn, firstAidEn, notificationsEn, telegramEn, adminEn, ayuEn, ayuAnswerEn, ayuPanelEn, summaryEn, dataControlsEn, settingsEn, uxPagesEn, onboardingEn, showcaseEn, walkthroughEn, processingEn, ayuPlanEn, ayuVisitPrepEn, ayuSnoozeEn, ayuSelfReportEn, ayuCircleEn, placesPharmacyEn, placesBloodEn, placesLabEn, placesLiveEn, placesToiletEn, agentEn, voiceModeEn, speakersEn, autofillReviewEn);
