import { allBlocks } from "./guides";
import { SITUATION_TAGS } from "./guideSchema";

export const SCAM_SITUATION_TAGS = SITUATION_TAGS;
export type ScamSituationTag = (typeof SCAM_SITUATION_TAGS)[number];
export const MAX_SCAM_TEXT = 1200;

const clues = {
  otp_or_pin: /\b(?:otp|upi[ -]?pin|one.time password|verification code)\b|ഒടിപി|ഒ ടി പി|യുപിഐ പിൻ|ओटीपी|ओ टी पी|यूपीआई पिन/u,
  scheme_or_refund_fee: /\b(?:scheme refund|refund fee|yojana|ayushman|processing fee)\b|(?:scheme|refund).{0,30}(?:fee|pay|charge|paisa)|റീഫണ്ട|പദ്ധതി.{0,28}(?:ഫീസ്|പണം)|योजना.{0,30}(?:शुल्क|फीस|पैसे)|रिफंड/u,
  blood_payment: /(?:blood|donor|khoon|raktham).{0,30}(?:fee|pay|paisa|money)|(?:pay|fee|paisa).{0,30}(?:blood|donor|khoon)|രക്ത.{0,25}(?:പണം|ഫീസ്)|(?:खून|रक्त).{0,25}(?:पैसे|शुल्क)/u,
  medicine_delivery_payment: /(?:medicine|medicines|dawai|davai).{0,22}(?:delivery|courier|cod)|മരുന്ന്.{0,24}(?:ഡെലിവറി|പണം)|दवा.{0,24}(?:डिलीवरी|पैसे)/u,
  impersonation_kyc: /\bkyc\b|(?:bank|insurer).{0,24}(?:blocked|block|verification)|കെവൈസി|കെ വൈ സി|बैंक.{0,16}(?:ब्लॉक|बंद)|केवाईसी|के वाई सी/u,
  link_or_app: /\b(?:link kholo|link thurakku|click.{0,12}link|unknown link|screen[ -]?shar(?:e|ing)|apk|remote access)\b|ലിങ്ക്|സ്ക്രീൻ ഷെയർ|लिंक|स्क्रीन शेयर/u,
  threat_or_urgency: /\b(?:digital arrest|abhi karo|udan cheyyu|immediately|right now|urgent|arrest warrant|sim.{0,12}block)\b|അറസ്റ്റ്|ഉടൻ.{0,20}ചെയ്യ|गिरफ्तारी|गिरफ़्तारी|तुरंत|अभी करो/u,
} satisfies Record<ScamSituationTag, RegExp>;

export function matchScamSituations(input: string): ScamSituationTag[] {
  const text = input.slice(0, MAX_SCAM_TEXT).normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");
  return SCAM_SITUATION_TAGS.filter((tag) => clues[tag].test(text));
}

const entries = allBlocks().filter((entry) => entry.guideId === "scam-warning-signs");

export function buildScamGuidance(tags: readonly ScamSituationTag[]) {
  const warnings = entries.filter(({ block }) => tags.some((tag) => block.tags.includes(tag)));
  const nextSteps = entries.filter(({ block }) => block.tags.includes("next_step"));
  const sources = new Map([...warnings, ...nextSteps].flatMap((entry) => entry.sources.map((source) => [source.id, source] as const)));
  return {
    warnings: warnings.map(({ block }) => block),
    nextSteps: nextSteps.map(({ block }) => block),
    sources: [...sources.values()],
    lastVerified: entries[0]?.lastVerified ?? "",
    disclaimerMode: "rules_and_cited_guide" as const,
  };
}
