import { consultationsOf, type Records } from "@/lib/ayu/answer";
import { localDateIn } from "@/lib/plan/dates";
import { fmtQty } from "@/lib/plan/format";
import { readbackTemplate } from "@/lib/plan/readback";
import { normalize } from "@/lib/plan/urgent";

const PLAN_PHRASES: readonly string[] = [
  "my medicines",
  "what medicines am i taking",
  "current medicines",
  "my care plan",
  "active plan",
  "मेरी दवाइयां", // Pending native review
  "എന്റെ മരുന്നുകൾ", // Pending native review
];

const NORMALIZED_PLAN_PHRASES = PLAN_PHRASES.map(normalize);

export function detectPlanQuestion(text: string): boolean {
  const normalized = normalize(text);
  return NORMALIZED_PLAN_PHRASES.some((phrase) => normalized.includes(phrase));
}

export type PlanFact = {
  planId: string;
  medicine: string;
  strength: string | null;
  dose: string | null;
  timing: string | null;
  verifiedOn: string;
  consultationId: string | null;
  consultationDate: string | null;
};

function planTiming(p: Records["plans"][number]): string | null {
  const tm = readbackTemplate("en-IN");
  const parts = [
    p.frequency ? tm.freq[p.frequency] : null,
    p.weekday ? tm.day[p.weekday] : null,
    p.mealTiming ? tm.meal(p.mealTiming).toLowerCase() : null,
    p.explicitTimes?.length ? `at ${p.explicitTimes.join(", ")}` : null,
  ].filter((x): x is string => Boolean(x));
  return parts.length > 0 ? parts.join(", ") : null;
}

// Active plans only, sorted by medicine name; dates are local YYYY-MM-DD in timeZone.
export function activePlanFacts(r: Records, timeZone: string): PlanFact[] {
  const consultById = new Map(consultationsOf(r, timeZone, "en-IN").map((c) => [c.id, c]));
  return r.plans
    .filter((p) => p.profileId === r.profileId && p.status === "active")
    .map((p) => {
      const consultationId = p.consultationId || null;
      const consult = consultationId ? consultById.get(consultationId) : undefined;
      return {
        planId: p.id,
        medicine: p.nameRaw,
        strength: fmtQty(p.strength),
        dose: fmtQty(p.dose),
        timing: planTiming(p),
        verifiedOn: localDateIn(p.verification.verifiedAt, timeZone),
        consultationId,
        consultationDate: consult?.date ?? null,
      };
    })
    .sort((a, b) => a.medicine.localeCompare(b.medicine) || a.planId.localeCompare(b.planId));
}
