// Donor eligibility self-check (F-BLD-1). A deterministic checklist from the National Standards for Blood
// Centres (MoHFW, 2022), Annexure 4 "Criteria for Selection of Blood Donor". It compares answers with the
// standard's stated thresholds and nothing else: no values are interpreted and the result is never a medical
// verdict. Clause numbers are the S.No. column of Annexure 4 (verified against the published PDF).
import { addDays, isLocalDate } from "@/lib/plan/dates";

export type Tri = "yes" | "no" | "unsure";
export type Sex = "male" | "female" | "unsure";
export type Volume = 350 | 450;

export const TIMED_IDS = [
  "malaria",
  "typhoid",
  "dengue",
  "tuberculosis",
  "major-surgery",
  "minor-surgery",
  "transfusion",
  "delivery",
  "abortion",
  "breastfeeding",
  "vaccine-non-live",
  "vaccine-live",
  "vaccine-rabies",
  "antibiotics",
] as const;
export type TimedId = (typeof TIMED_IDS)[number];

export const PERMANENT_IDS = ["malignancy", "allergic", "kidney", "autoimmune", "bleeding", "hiv-hbv-hcv"] as const;
export type PermanentId = (typeof PERMANENT_IDS)[number];

type FixedId =
  | "age-min"
  | "age-max"
  | "age-first-time"
  | "weight-350"
  | "weight-450"
  | "interval-male"
  | "interval-female"
  | "interval-needs-sex"
  | "interval-unsure"
  | "hb-min";
export type RuleId = FixedId | TimedId | PermanentId;

export type Source = { doc: "NSBC 2022"; annex: string; clause: string };
export type Rule = { id: RuleId; source: Source };

const src = (clause: string): Source => ({ doc: "NSBC 2022", annex: "Annexure 4", clause });

export const RULES: readonly Rule[] = [
  { id: "age-min", source: src("2") },
  { id: "age-max", source: src("2") },
  { id: "age-first-time", source: src("2") },
  { id: "weight-350", source: src("3") },
  { id: "weight-450", source: src("3") },
  { id: "interval-male", source: src("4") },
  { id: "interval-female", source: src("4") },
  { id: "interval-needs-sex", source: src("4") },
  { id: "interval-unsure", source: src("4") },
  { id: "hb-min", source: src("9") },
  { id: "malaria", source: src("58") },
  { id: "typhoid", source: src("59") },
  { id: "dengue", source: src("60") },
  { id: "tuberculosis", source: src("62") },
  { id: "major-surgery", source: src("24") },
  { id: "minor-surgery", source: src("25") },
  { id: "transfusion", source: src("26") },
  { id: "delivery", source: src("15") },
  { id: "abortion", source: src("16") },
  { id: "breastfeeding", source: src("17") },
  { id: "vaccine-non-live", source: src("79") },
  { id: "vaccine-live", source: src("80") },
  { id: "vaccine-rabies", source: src("82") },
  { id: "antibiotics", source: src("92") },
  { id: "malignancy", source: src("76") },
  { id: "allergic", source: src("77") },
  { id: "kidney", source: src("69") },
  { id: "autoimmune", source: src("73") },
  { id: "bleeding", source: src("75") },
  { id: "hiv-hbv-hcv", source: src("12, 46, 52, 53") },
];

export const AGE_MIN = 18;
export const AGE_MAX = 65;
export const AGE_FIRST_TIME_MAX = 60;
export const WEIGHT_350_MIN = 45;
export const WEIGHT_450_ABOVE = 55;
export const INTERVAL_DAYS = { male: 90, female: 120 } as const;
export const HB_MIN = 12.5;

// What starts the deferral clock: the date you recovered, the date of cure, the date it happened or the last dose.
export type DateKind = "recovery" | "cure" | "event" | "lastDose" | "none";
export type Timed = { n: number; unit: "days" | "months"; date: DateKind; femaleOnly?: true };

export const TIMED: Record<TimedId, Timed> = {
  malaria: { n: 3, unit: "months", date: "recovery" },
  typhoid: { n: 12, unit: "months", date: "recovery" },
  dengue: { n: 6, unit: "months", date: "recovery" },
  tuberculosis: { n: 24, unit: "months", date: "cure" },
  "major-surgery": { n: 12, unit: "months", date: "recovery" },
  "minor-surgery": { n: 6, unit: "months", date: "recovery" },
  transfusion: { n: 12, unit: "months", date: "event" },
  delivery: { n: 12, unit: "months", date: "event", femaleOnly: true },
  abortion: { n: 6, unit: "months", date: "event", femaleOnly: true },
  breastfeeding: { n: 0, unit: "months", date: "none", femaleOnly: true },
  "vaccine-non-live": { n: 14, unit: "days", date: "event" },
  "vaccine-live": { n: 28, unit: "days", date: "event" },
  "vaccine-rabies": { n: 12, unit: "months", date: "event" },
  antibiotics: { n: 14, unit: "days", date: "lastDose" },
};

export type TimedAnswer = { answer: Tri; date: string | null };

export type EligibilityInput = {
  sex: Sex | null;
  // NaN means the text was not a number; null means not answered.
  age: number | null;
  donated: Tri | null;
  lastDonation: string | null;
  weightKg: number | null;
  volume: Volume | null;
  hb: number | null;
  timed: Partial<Record<TimedId, TimedAnswer>>;
  permanent: Partial<Record<PermanentId, Tri>>;
};

export type Reason = { ruleId: RuleId; params: Record<string, string | number> };
export type EligibilityResult = {
  outcome: "may_be_eligible" | "ask_centre";
  reasons: Reason[];
  nextEligibleDate: string | null;
  centreChecks: string[];
};

// Information only: the centre measures these on the day (Annexure 4 clauses 5, 6, 7, 9 and 10).
export const CENTRE_CHECKS = ["blood-pressure", "pulse", "temperature", "haemoglobin", "last-meal"] as const;

export const emptyInput = (): EligibilityInput => ({
  sex: null,
  age: null,
  donated: null,
  lastDonation: null,
  weightKg: null,
  volume: null,
  hb: null,
  timed: {},
  permanent: {},
});

export function parseNum(s: string): number | null {
  const v = s.trim();
  if (v === "") return null;
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : Number.NaN;
}

const pad = (n: number, w: number) => String(n).padStart(w, "0");

// Calendar months, clamped to the last day of a shorter month (31 Aug + 6 months = 28 Feb).
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12);
  const nm = t % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${pad(ny, 4)}-${pad(nm + 1, 2)}-${pad(Math.min(d, last), 2)}`;
}

const needsDate = (id: TimedId) => TIMED[id].date !== "none";
export const timedIdsFor = (sex: Sex | null): TimedId[] => TIMED_IDS.filter((id) => !(TIMED[id].femaleOnly && sex === "male"));

const badNum = (v: number | null, lo: number, hi: number) => v === null || Number.isNaN(v) || v < lo || v > hi;
const okDate = (d: string | null, today: string): d is string => d !== null && isLocalDate(d) && d <= today;

// Field ids that are missing or invalid. A form with any of these is not evaluated as eligible.
export function checkInput(i: EligibilityInput, today: string): string[] {
  const bad: string[] = [];
  if (i.sex === null) bad.push("sex");
  if (badNum(i.age, 1, 120) || !Number.isInteger(i.age)) bad.push("age");
  if (i.donated === null) bad.push("donated");
  else if (i.donated === "yes" && !okDate(i.lastDonation, today)) bad.push("lastDonation");
  if (badNum(i.weightKg, 1, 300)) bad.push("weight");
  if (i.volume === null) bad.push("volume");
  if (i.hb !== null && (Number.isNaN(i.hb) || i.hb <= 0 || i.hb > 30)) bad.push("hb");
  for (const id of timedIdsFor(i.sex)) {
    const a = i.timed[id];
    if (!a || (a.answer === "yes" && needsDate(id) && !okDate(a.date, today))) bad.push(`timed.${id}`);
  }
  for (const id of PERMANENT_IDS) if (!i.permanent[id]) bad.push(`permanent.${id}`);
  return bad;
}

export function evaluateEligibility(i: EligibilityInput, today: string): EligibilityResult {
  const reasons: Reason[] = [];
  const ends: string[] = [];
  const done = (): EligibilityResult => ({
    outcome: reasons.length === 0 && checkInput(i, today).length === 0 ? "may_be_eligible" : "ask_centre",
    reasons,
    nextEligibleDate: ends.length ? ends.reduce((a, b) => (a > b ? a : b)) : null,
    centreChecks: [...CENTRE_CHECKS],
  });
  if (checkInput(i, today).length) return done();
  const age = i.age as number;
  const weight = i.weightKg as number;

  if (age < AGE_MIN) reasons.push({ ruleId: "age-min", params: { min: AGE_MIN, age } });
  else if (age > AGE_MAX) reasons.push({ ruleId: "age-max", params: { max: AGE_MAX, age } });
  else if (age > AGE_FIRST_TIME_MAX && i.donated !== "yes") reasons.push({ ruleId: "age-first-time", params: { max: AGE_FIRST_TIME_MAX, age } });

  if (i.volume === 350 && weight < WEIGHT_350_MIN) reasons.push({ ruleId: "weight-350", params: { min: WEIGHT_350_MIN, weight } });
  if (i.volume === 450 && weight <= WEIGHT_450_ABOVE) reasons.push({ ruleId: "weight-450", params: { above: WEIGHT_450_ABOVE, weight } });

  if (i.sex === "unsure") reasons.push({ ruleId: "interval-needs-sex", params: {} });
  if (i.donated === "unsure") reasons.push({ ruleId: "interval-unsure", params: {} });
  if (i.donated === "yes" && i.sex !== "unsure") {
    const sex = i.sex === "male" ? "male" : "female";
    const days = INTERVAL_DAYS[sex];
    const last = i.lastDonation as string;
    const end = addDays(last, days);
    if (end > today) {
      reasons.push({ ruleId: `interval-${sex}`, params: { days, last, until: end } });
      ends.push(end);
    }
  }

  if (i.hb !== null && i.hb < HB_MIN) reasons.push({ ruleId: "hb-min", params: { min: HB_MIN, value: i.hb } });

  for (const id of timedIdsFor(i.sex)) {
    const a = i.timed[id] as TimedAnswer;
    if (a.answer === "unsure") reasons.push({ ruleId: id, params: { answer: "unsure" } });
    else if (a.answer === "yes") {
      if (!needsDate(id)) {
        reasons.push({ ruleId: id, params: {} });
        continue;
      }
      const t = TIMED[id];
      const end = t.unit === "months" ? addMonths(a.date as string, t.n) : addDays(a.date as string, t.n);
      if (end > today) {
        reasons.push({ ruleId: id, params: { until: end } });
        ends.push(end);
      }
    }
  }

  for (const id of PERMANENT_IDS) {
    const a = i.permanent[id];
    if (a === "yes") reasons.push({ ruleId: id, params: {} });
    else if (a === "unsure") reasons.push({ ruleId: id, params: { answer: "unsure" } });
  }
  return done();
}
