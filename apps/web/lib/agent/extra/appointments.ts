import type { FollowUp } from "@/lib/db/plans";
import { createT } from "@/lib/i18n/t";

type Context = {
  profileId: string;
  locale: "en" | "hi" | "ml";
  repos: { plans: { listFollowUps(profileId: string): Promise<FollowUp[]> } | null };
  guard<T>(work: Promise<T>): Promise<T>;
};

export async function listAppointments(_args: Record<string, unknown>, ctx: Context) {
  const t = createT(ctx.locale);
  if (!ctx.repos.plans) return { forModel: { status: "unavailable" }, say: t("agentExtra.unavailable") };
  const rows = await ctx.guard(ctx.repos.plans.listFollowUps(ctx.profileId));
  const items = rows.map(({ localDate, localTime, facility, status }) => ({ localDate, localTime, facility, status }));
  return { forModel: { count: items.length }, card: { kind: "appointments", items }, say: t(items.length ? "agentExtra.appointments" : "agentExtra.empty") };
}

export async function addAppointment(_args: Record<string, unknown>, ctx: Pick<Context, "locale">) {
  return { forModel: { status: "unavailable" }, say: createT(ctx.locale)("agentExtra.appointmentUnavailable") };
}
