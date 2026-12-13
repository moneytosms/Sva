import type { ExportRepository } from "@/lib/db/export";
import { createT } from "@/lib/i18n/t";
import { buildSummary, defaultRange, summaryRows } from "@/lib/plan/summary";

type Context = {
  profileId: string;
  locale: "en" | "hi" | "ml";
  repos: { exporter: Pick<ExportRepository, "build"> | null };
  guard<T>(work: Promise<T>): Promise<T>;
};

export async function prepareVisit(_args: Record<string, unknown>, ctx: Context) {
  const t = createT(ctx.locale);
  if (!ctx.repos.exporter) return { forModel: { status: "unavailable" }, say: t("agentExtra.unavailable") };
  const data = await ctx.guard(ctx.repos.exporter.build(ctx.profileId));
  const timeZone = data.profile.timezone;
  const range = defaultRange(new Date(data.generatedAt), timeZone);
  const summary = buildSummary(summaryRows(data), { ...range, timeZone, generatedAt: new Date(data.generatedAt) }, t);
  const questions = (data.profile.preparedQuestions ?? []).map(({ text }) => text);
  return { forModel: { status: "shown_on_screen", questions: questions.length }, card: { kind: "visit", summary, questions }, say: t("agentExtra.visitReady") };
}
