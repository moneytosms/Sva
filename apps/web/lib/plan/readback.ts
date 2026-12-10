// Readback of the displayed medication proposal (#18). Pure and deterministic.
// The medicine name is copied exactly as in the source (never translated or
// transliterated); numbers, units, clock times and dates are read as displayed.
// Missing fields are read as "not given". No advice, no interpretation.
// The wording lives in the i18n catalog `ayu` (lib/i18n/messages/{en,ml,hi}/ayu.ts);
// the Malayalam and Hindi wording there was approved by @nidheerakesh on 2026-11-30.
import { cpLen } from "@sva/contracts";
import type { MessageKey } from "@/lib/i18n/messages";
import { createT } from "@/lib/i18n/t";
import { fieldValue, fmtQty } from "./format";
import { type MedField, MED_FIELDS, type MedicationProposal } from "./medication";

export type ReadbackLocale = "en-IN" | "ml-IN" | "hi-IN";
export type Readback = { text: string; locale: ReadbackLocale; key: string };

export const MAX_SPEAK_CHARS = 500;

type Meal = NonNullable<MedicationProposal["mealTiming"]["value"]>;
type Day = NonNullable<MedicationProposal["weekday"]["value"]>;
type Freq = NonNullable<MedicationProposal["frequency"]["value"]>;

type Template = {
  intro: string;
  labels: Record<MedField, string>;
  notGiven: string;
  unclear: string;
  freq: Record<Freq, string>;
  day: Record<Day, string>;
  meal: (m: Meal) => string;
  revision: (n: number) => string;
  stop: string;
};

const MEAL_KEYS: Record<Meal["relation"], Record<Meal["meal"], MessageKey>> = {
  before: {
    breakfast: "ayu.readback.meal.before.breakfast",
    lunch: "ayu.readback.meal.before.lunch",
    dinner: "ayu.readback.meal.before.dinner",
    food: "ayu.readback.meal.before.food",
  },
  after: {
    breakfast: "ayu.readback.meal.after.breakfast",
    lunch: "ayu.readback.meal.after.lunch",
    dinner: "ayu.readback.meal.after.dinner",
    food: "ayu.readback.meal.after.food",
  },
  with: {
    breakfast: "ayu.readback.meal.with.breakfast",
    lunch: "ayu.readback.meal.with.lunch",
    dinner: "ayu.readback.meal.with.dinner",
    food: "ayu.readback.meal.with.food",
  },
};

export function readbackTemplate(locale: ReadbackLocale): Template {
  const t = createT(locale);
  return {
    intro: t("ayu.readback.intro"),
    labels: {
      name: t("ayu.readback.labels.name"),
      strength: t("ayu.readback.labels.strength"),
      dose: t("ayu.readback.labels.dose"),
      frequency: t("ayu.readback.labels.frequency"),
      weekday: t("ayu.readback.labels.weekday"),
      mealTiming: t("ayu.readback.labels.mealTiming"),
      explicitTimes: t("ayu.readback.labels.explicitTimes"),
      startDate: t("ayu.readback.labels.startDate"),
    },
    notGiven: t("ayu.readback.notGiven"),
    unclear: t("ayu.readback.unclear"),
    freq: {
      daily: t("ayu.readback.freq.daily"),
      twice_daily: t("ayu.readback.freq.twice_daily"),
      weekly: t("ayu.readback.freq.weekly"),
    },
    day: {
      mon: t("ayu.readback.day.mon"),
      tue: t("ayu.readback.day.tue"),
      wed: t("ayu.readback.day.wed"),
      thu: t("ayu.readback.day.thu"),
      fri: t("ayu.readback.day.fri"),
      sat: t("ayu.readback.day.sat"),
      sun: t("ayu.readback.day.sun"),
    },
    meal: (m) => t(MEAL_KEYS[m.relation][m.meal]),
    revision: (n) => t("ayu.readback.revision", { n }),
    stop: t("ayu.readback.stop"),
  };
}

function value(p: MedicationProposal, k: MedField, t: Template): string | null {
  switch (k) {
    case "frequency":
      return p.frequency.value ? t.freq[p.frequency.value] : null;
    case "weekday":
      return p.weekday.value ? t.day[p.weekday.value] : null;
    case "mealTiming":
      return p.mealTiming.value ? t.meal(p.mealTiming.value) : null;
    case "strength":
      return fmtQty(p.strength.value);
    case "dose":
      return fmtQty(p.dose.value);
    default:
      return fieldValue(p, k);
  }
}

// Identifies the exact displayed values, their evidence and the transcript revision.
export function readbackKey(p: MedicationProposal, revision: number): string {
  return JSON.stringify([revision, MED_FIELDS.map((k) => [p[k].status, p[k].value, p[k].evidence])]);
}

export function readback(p: MedicationProposal, locale: ReadbackLocale, revision: number): Readback {
  const t = readbackTemplate(locale);
  const parts = MED_FIELDS.map((k) => {
    const v = p[k].status === "ambiguous" ? t.unclear : (value(p, k, t) ?? t.notGiven);
    return `${t.labels[k]}: ${v}${t.stop}`;
  });
  return { text: [t.intro, ...parts, t.revision(revision)].join(" "), locale, key: readbackKey(p, revision) };
}

export const tooLong = (r: Readback) => cpLen(r.text) > MAX_SPEAK_CHARS;
