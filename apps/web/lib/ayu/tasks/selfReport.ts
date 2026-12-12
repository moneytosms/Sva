import { normalize } from "@/lib/plan/urgent";

// A spoken self-report becomes a draft the user confirms (#334, saved in 22b). The
// parser never interprets a value and never infers a unit: what is not said stays null.
// Native cues mirror the statement forms in lib/ayu/rules.ts and are pending native review.

export type Metric = "blood_pressure" | "blood_sugar" | "weight" | "temperature";
export type SelfReportDraft =
  | { kind: "dose"; medicine: string | null; slot: string | null; outcome: "taken" | "skipped" }
  | { kind: "symptom"; text: string }
  | { kind: "reading"; metric: Metric | null; value: string; unit: string | null };

const cues = (words: string[]) => words.map(normalize);

const TAKEN = cues(["i took", "i have taken", "i've taken", "took my", "kazhichu", "കഴിച്ചു", "le li", "ले ली", "ले लिया"]);
const SKIPPED = cues(["i skipped", "i did not take", "i didn't take", "skipped my"]);
const SLOT = /\b(morning|afternoon|evening|night|breakfast|lunch|dinner)\b/;
// The word after "my" is a medicine only if it is not a time of day or a generic dose word.
const NOT_A_MEDICINE = new Set(["morning", "afternoon", "evening", "night", "breakfast", "lunch", "dinner", "tablet", "tablets", "pill", "pills", "medicine", "medicines", "medication", "dose", "doses"]);
const MY = /\bmy\s+(\p{L}[\p{L}\p{M}'-]*)/giu;

// Questions are never reports.
const QUESTION = /^(did|do|does|have|has|was|were|is|are|am|what|when|how|should|can|could|will|why|which|who)\b/;

const SYMPTOM_WORD =
  "(headaches?|fever|cough|cold|dizz(y|iness)|giddy|sick|nauseous|nausea|weak|faint|unwell|vomiting|stomach ?aches?|body ?aches?|back ?aches?|sore throat|rash|diarrh(o)?ea|loose motions|pains?|aches?)";
const SYMPTOM_EN = new RegExp(`\\bi\\b.*\\b(have|had|got|having|feel|felt|feeling)\\b.*\\b${SYMPTOM_WORD}\\b`);
const SYMPTOM_BODY = /\bmy (head|stomach|tummy|back|throat|tooth|chest|body|legs?|knees?|joints?) (hurts?|aches?|pains?)\b/;
const NEGATION = /\b(no|not|never|without)\b|n't\b/;
const NATIVE_SYMPTOM = cues(["दर्द है", "बुखार है", "खांसी है", "दर्द हो रहा", "चक्कर आ रहे", "उल्टी हो रही"]);
const NATIVE_SYMPTOM_PAIRS: [string[], string[]][] = [
  [cues(["വേദന", "പനി", "ചുമ", "തലകറക്ക", "ഛർദ്ദി"]), cues(["ഉണ്ട്", "മുതൽ", "തുടങ്ങി"])],
  [cues(["दर्द", "बुखार", "खांसी", "चक्कर", "उल्टी"]), cues(["मुझे", "कल से", "था", "थी"])],
];
const ROMAN_SYMPTOM = /\b(bukhaa?r|dard|sir ?dard|khansi|chakkar|ulti)( hai| tha| thi| ho raha| ho rahi)\b|\b(thalavedana|vedana|pani|chuma)( undu| und)\b/;

// Cue words for a reading. The earliest cue in the text wins.
const METRICS: [RegExp, Metric][] = [
  [/(?<!\p{L})(bp|blood pressure)(?!\p{L})|ബിപി|बीपी/iu, "blood_pressure"],
  [/(?<!\p{L})(sugar|glucose)(?!\p{L})|ഷുഗർ|शुगर/iu, "blood_sugar"],
  [/(?<!\p{L})weight(?!\p{L})/iu, "weight"],
  [/(?<!\p{L})temperature(?!\p{L})/iu, "temperature"],
];
const DIGIT = "[0-9०-९൦-൯]";
const NUMBER = new RegExp(`${DIGIT}+(?:\\.${DIGIT}+)?(?:/${DIGIT}+(?:\\.${DIGIT}+)?)?`, "gu");
const UNIT = /^\s*(mmhg|mg\/dl|mmol\/l|°f|°c|kg|f|c)(?!\p{L})/iu;

function detectDose(input: string, t: string): SelfReportDraft | null {
  const outcome = SKIPPED.some((c) => t.includes(c)) ? "skipped" : TAKEN.some((c) => t.includes(c)) ? "taken" : null;
  if (!outcome) return null;
  let medicine: string | null = null;
  for (const m of input.matchAll(MY)) {
    const word = m[1] ?? "";
    if (!NOT_A_MEDICINE.has(word.toLowerCase())) {
      medicine = word;
      break;
    }
  }
  return { kind: "dose", medicine, slot: SLOT.exec(t)?.[1] ?? null, outcome };
}

function detectReading(input: string): SelfReportDraft | null {
  let cue: { metric: Metric; start: number; end: number } | null = null;
  for (const [re, metric] of METRICS) {
    const m = re.exec(input);
    if (m && (!cue || m.index < cue.start)) cue = { metric, start: m.index, end: m.index + m[0].length };
  }
  if (!cue) return null;

  // The number closest to the cue is the reading: "since 2 days my sugar was 142" gives 142.
  let number: { text: string; end: number } | null = null;
  let gap = Infinity;
  for (const m of input.matchAll(NUMBER)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const d = start >= cue.end ? start - cue.end : cue.start - end;
    if (d < gap) {
      gap = d;
      number = { text: m[0], end };
    }
  }
  if (!number) return null;

  const unit = UNIT.exec(input.slice(number.end))?.[1] ?? null;
  return { kind: "reading", metric: cue.metric, value: number.text, unit };
}

function isSymptom(t: string): boolean {
  if (!NEGATION.test(t) && (SYMPTOM_EN.test(t) || SYMPTOM_BODY.test(t))) return true;
  return (
    NATIVE_SYMPTOM.some((w) => t.includes(w)) ||
    NATIVE_SYMPTOM_PAIRS.some(([a, b]) => a.some((w) => t.includes(w)) && b.some((w) => t.includes(w))) ||
    ROMAN_SYMPTOM.test(t)
  );
}

export function detectSelfReport(text: string): SelfReportDraft | null {
  const input = text.trim();
  const t = normalize(input);
  if (!t || t.endsWith("?") || QUESTION.test(t)) return null;

  const dose = detectDose(input, t);
  if (dose) return dose;
  const reading = detectReading(input);
  if (reading) return reading;
  return isSymptom(t) ? { kind: "symptom", text: input } : null;
}
