import { call } from "./messages/call";
import { agentExtra } from "./messages/agentExtra";
import type { MessageKey } from "./messages";
import { shell } from "./messages/shell";
import { language } from "./messages/language";
import { account } from "./messages/account";
import { consultation } from "./messages/consultation";
import { receipt } from "./messages/receipt";
import { today } from "./messages/today";
import { visit } from "./messages/visit";
import { readings } from "./messages/readings";
import { adherence } from "./messages/adherence";
import { ux } from "./messages/ux";
import { circle } from "./messages/circle";
import { sharing } from "./messages/sharing";
import { circleView } from "./messages/circleView";
import { consultationFlow } from "./messages/consultation-flow";
import { dosesNudge } from "./messages/dosesNudge";
import { voice } from "./messages/voice";
import { voiceMode } from "./messages/voiceMode";
import { processing } from "./messages/processing";
import { ayuHelp } from "./messages/ayu-help";
import { refills } from "./messages/refills";
import { cloudSpeech } from "./messages/cloudSpeech";
import { reminders } from "./messages/reminders";
import { inbox } from "./messages/inbox";
import { documents } from "./messages/documents";
import { bills } from "./messages/bills";
import { docProposals } from "./messages/docProposals";
import { ocr } from "./messages/ocr";
import { ocrExternal } from "./messages/ocrExternal";
import { checklists } from "./messages/checklists";
import { guidesAsk } from "./messages/guidesAsk";
import { schemes } from "./messages/schemes";
import { civic } from "./messages/civic";
import { places } from "./messages/places";
import { uxPages } from "./messages/ux-pages";
import { sos } from "./messages/sos";
import { firstAid } from "./messages/firstAid";
import { notifications } from "./messages/notifications";
import { telegram } from "./messages/telegram";
import { blood } from "./messages/blood";
import { bloodRequest } from "./messages/bloodRequest";
import { bloodCompose } from "./messages/bloodCompose";
import { donor } from "./messages/donor";
import { ayu } from "./messages/ayu";
import { ayuAnswer } from "./messages/ayuAnswer";
import { ayuPanel } from "./messages/ayuPanel";
import { summary } from "./messages/summary";
import { dataControls } from "./messages/dataControls";
import { settings } from "./messages/settings";
import type { FeatureCatalog } from "./types";

import { onboarding } from "./messages/onboarding";
import { admin } from "./messages/admin";
import { showcase } from "./messages/showcase";
import { walkthrough } from "./messages/walkthrough";
import { ayuPlan } from "./messages/ayuPlan";
import { ayuVisitPrep } from "./messages/ayuVisitPrep";
import { ayuSnooze } from "./messages/ayuSnooze";
import { ayuSelfReport } from "./messages/ayuSelfReport";
import { ayuCircle } from "./messages/ayuCircle";
import { placesPharmacy } from "./messages/placesPharmacy";
import { placesBlood } from "./messages/placesBlood";
import { placesLab } from "./messages/placesLab";
import { placesLive } from "./messages/placesLive";
import { placesToilet } from "./messages/placesToilet";
import { agent } from "./messages/agent";
import { speakers } from "./messages/speakers";
import { autofillReview } from "./messages/autofillReview";
const CATALOGS = [call, agentExtra, shell, language, account, consultation, receipt, today, visit, readings, adherence, ux, circle, sharing, circleView, consultationFlow, dosesNudge, voice, ayuHelp, refills, cloudSpeech, reminders, inbox, documents, bills, docProposals, ocr, ocrExternal, checklists, places, civic, schemes, guidesAsk, blood, bloodCompose, bloodRequest, donor, sos, firstAid, notifications, telegram, admin, ayu, ayuAnswer, ayuPanel, summary, dataControls, settings, uxPages, onboarding, showcase, walkthrough, processing, ayuPlan, ayuVisitPrep, ayuSnooze, ayuSelfReport, ayuCircle, placesPharmacy, placesBlood, placesLab, placesLive, placesToilet, agent, voiceMode, speakers, autofillReview] as const;

// Every locale at once, for tests and tooling. Client code must not import this: it would put
// ml and hi back into the shell bundle (see locales.ts).
export const MESSAGES: FeatureCatalog<MessageKey> = {
  en: Object.assign({}, ...CATALOGS.map((c) => c.en)),
  ml: Object.assign({}, ...CATALOGS.map((c) => c.ml)),
  hi: Object.assign({}, ...CATALOGS.map((c) => c.hi)),
};
