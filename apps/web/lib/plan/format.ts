import { createT, type TFunction } from "../i18n/t";
import type { MedField, MedicationProposal } from "./medication";

const en = createT("en-IN");

const FREQ = { daily: "today.format.freq.daily", twice_daily: "today.format.freq.twiceDaily", weekly: "today.format.freq.weekly" } as const;
const DAYS = {
  mon: "today.format.day.mon",
  tue: "today.format.day.tue",
  wed: "today.format.day.wed",
  thu: "today.format.day.thu",
  fri: "today.format.day.fri",
  sat: "today.format.day.sat",
  sun: "today.format.day.sun",
} as const;
const MEAL = {
  before: { breakfast: "today.meal.before.breakfast", lunch: "today.meal.before.lunch", dinner: "today.meal.before.dinner", food: "today.meal.before.food" },
  after: { breakfast: "today.meal.after.breakfast", lunch: "today.meal.after.lunch", dinner: "today.meal.after.dinner", food: "today.meal.after.food" },
  with: { breakfast: "today.meal.with.breakfast", lunch: "today.meal.with.lunch", dinner: "today.meal.with.dinner", food: "today.meal.with.food" },
} as const;

type Qty = { value: number; unit: string } | null;
type Meal = { relation: keyof typeof MEAL; meal: keyof (typeof MEAL)["before"] } | null;

export const fmtQty = (q: Qty) => (q ? `${q.value} ${q.unit}` : null);
export const fmtFreq = (f: keyof typeof FREQ | null, t: TFunction = en) => (f ? t(FREQ[f]) : null);
export const fmtDay = (d: keyof typeof DAYS | null, t: TFunction = en) => (d ? t(DAYS[d]) : null);
export const fmtMeal = (m: Meal, t: TFunction = en) => (m ? t(MEAL[m.relation][m.meal]) : null);

export function fieldValue(p: MedicationProposal, k: MedField): string | null {
  switch (k) {
    case "name":
      return p.name.value;
    case "strength":
      return fmtQty(p.strength.value);
    case "dose":
      return fmtQty(p.dose.value);
    case "frequency":
      return fmtFreq(p.frequency.value);
    case "weekday":
      return fmtDay(p.weekday.value);
    case "mealTiming":
      return fmtMeal(p.mealTiming.value);
    case "explicitTimes":
      return p.explicitTimes.value?.join(", ") ?? null;
    case "startDate":
      return p.startDate.value;
  }
}
