// Snapshot of the current readback output for every meal, frequency, weekday, missing and ambiguous case, in every locale.
// Guards the readback text while its strings move into the i18n catalogs (#134).
import { type Evidence, MedicationProposal } from "@sva/contracts";
import { describe, expect, it } from "vitest";
import { buildProposal, EMPTY_FORM, type MedForm, type MedicationProposal as Proposal } from "../lib/plan/medication";
import { readback, type ReadbackLocale } from "../lib/plan/readback";

const ID = "11111111-1111-4111-8111-111111111111";
const SEG = "22222222-2222-4222-8222-222222222222";
const LOCALES: ReadbackLocale[] = ["en-IN", "ml-IN", "hi-IN"];

const FULL: MedForm = {
  ...EMPTY_FORM,
  name: "Metformin",
  strengthValue: "500",
  strengthUnit: "mg",
  doseValue: "1",
  doseUnit: "tablet",
  frequency: "twice_daily",
  mealRelation: "after",
  meal: "breakfast",
  times: "08:00, 20:00",
  startDate: "2026-12-01",
};

const ev = (quote: string, startChar = 0): Evidence => ({ segmentId: SEG, revision: 2, startChar, endChar: startChar + Array.from(quote).length, quote });

function prop(f: MedForm): Proposal {
  const r = buildProposal(ID, f, {});
  if (!r.success) throw new Error(r.error.message);
  return r.data;
}

const CASES: [string, Proposal][] = [];
CASES.push(["all-fields-present", prop(FULL)]);
CASES.push(["all-fields-missing", prop(EMPTY_FORM)]);
CASES.push([
  "ambiguous-strength",
  MedicationProposal.parse({
    ...prop({ ...FULL, strengthValue: "" }),
    strength: { status: "ambiguous", origin: "extraction", evidence: ev("five hundred or two fifty"), value: null },
  }),
]);
for (const relation of ["before", "after", "with"] as const) {
  for (const meal of ["breakfast", "lunch", "dinner", "food"] as const) {
    CASES.push([`meal-${relation}-${meal}`, prop({ ...EMPTY_FORM, name: "Metformin", mealRelation: relation, meal })]);
  }
}
for (const weekday of ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const) {
  CASES.push([`weekly-weekday-${weekday}`, prop({ ...EMPTY_FORM, name: "Metformin", frequency: "weekly", weekday })]);
}
for (const frequency of ["daily", "twice_daily", "weekly"] as const) {
  CASES.push([`frequency-${frequency}`, prop({ ...EMPTY_FORM, name: "Metformin", frequency })]);
}

describe("readback catalog snapshot", () => {
  for (const locale of LOCALES) {
    it(`reads every case in ${locale}`, () => {
      for (const [name, p] of CASES) {
        expect(readback(p, locale, 2).text).toMatchSnapshot(`${locale} ${name}`);
      }
    });
  }
});
