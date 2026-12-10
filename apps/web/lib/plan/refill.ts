import type { StoredReport } from "@/lib/db/doses";
import type { MedicationPlan } from "@/lib/db/plans";
import type { RefillRecord } from "@/lib/db/refills";
import { slotsFor } from "./occurrences";

export const NUDGE_BELOW_DAYS = 5;

export type RefillStatus =
  | { known: false; shouldNudge: false }
  | { known: true; remaining: number; unit: string; daysLeft: number; shouldNudge: boolean };

// Dose units used per day at the plan's current schedule; 0 when it cannot be worked out.
export function dailyUsage(plan: MedicationPlan): number {
  const perDay = plan.frequency === "weekly" ? 1 / 7 : slotsFor(plan).length;
  const n = perDay * plan.dose.value;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Unique (date, slot) "taken" reports of one medicine logged after the count. Corrections copy a
// report to the new plan version (`carriedFrom`) and keep the original, so copies are ignored and
// (date, slot) dedupes the rest: one dose is never subtracted twice.
export function countTakenSince(candidateId: string, countedAtIso: string, reports: StoredReport[]): number {
  const since = Date.parse(countedAtIso);
  const seen = new Set<string>();
  for (const r of reports) {
    if (r.status !== "taken" || r.carriedFrom || !(Date.parse(r.loggedAt) > since)) continue;
    if (/^(.+?):v\d+$/.exec(r.planId)?.[1] !== candidateId) continue;
    seen.add(`${r.date}:${r.slot}`);
  }
  return seen.size;
}

export function computeRefillStatus(plan: MedicationPlan, record: RefillRecord | null, reports: StoredReport[]): RefillStatus {
  if (!record) return { known: false, shouldNudge: false };
  const remaining = Math.max(0, record.count - countTakenSince(record.candidateId, record.countedAt, reports) * plan.dose.value);
  const usage = dailyUsage(plan);
  // No usable schedule: no estimate, so no nudge.
  const daysLeft = usage > 0 ? remaining / usage : Number.POSITIVE_INFINITY;
  return { known: true, remaining, unit: record.unit, daysLeft, shouldNudge: daysLeft < NUDGE_BELOW_DAYS };
}
