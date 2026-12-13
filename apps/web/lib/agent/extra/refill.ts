import type { MedicationPlan } from "@/lib/db/plans";
import type { RefillRecord } from "@/lib/db/refills";
import type { StoredReport } from "@/lib/db/doses";
import { createT } from "@/lib/i18n/t";
import { computeRefillStatus } from "@/lib/plan/refill";

type Context = {
  profileId: string;
  locale: "en" | "hi" | "ml";
  repos: {
    plans: { listActive(profileId: string): Promise<MedicationPlan[]> } | null;
    refills: { list(profileId: string): Promise<RefillRecord[]>; listStoredTakenReports(profileId: string): Promise<StoredReport[]> } | null;
  };
  guard<T>(work: Promise<T>): Promise<T>;
};

export async function refillStatus(_args: Record<string, unknown>, ctx: Context) {
  const t = createT(ctx.locale);
  const { plans, refills } = ctx.repos;
  if (!plans || !refills) return { forModel: { status: "unavailable" }, say: t("agentExtra.unavailable") };
  const [medicines, records, reports] = await ctx.guard(Promise.all([
    plans.listActive(ctx.profileId), refills.list(ctx.profileId), refills.listStoredTakenReports(ctx.profileId),
  ]));
  const items = medicines.map((plan) => {
    const status = computeRefillStatus(plan, records.find((r) => r.candidateId === plan.candidateId) ?? null, reports);
    return { name: plan.nameRaw, known: status.known, remaining: status.known ? status.remaining : null, unit: status.known ? status.unit : null };
  });
  return { forModel: { count: items.length }, card: { kind: "refills", items }, say: t(items.length ? "agentExtra.refills" : "agentExtra.empty") };
}
