import type { RecordInput } from "@/lib/db/symptoms";
import { createT } from "@/lib/i18n/t";
import { draftSymptom } from "@/lib/plan/symptom";
import { isUrgent } from "@/lib/plan/urgent";

type Context = {
  locale: "en" | "hi" | "ml";
  timeZone: string;
  originalUtterance: string;
  repos: { symptoms: { record(input: RecordInput): Promise<unknown> } | null };
  guard<T>(work: Promise<T>): Promise<T>;
  confirm(card: { kind: "confirm"; title: string; readback: string; fields: { label: string; value: string }[] }): Promise<boolean>;
  commit<T>(write: (profileId: string) => Promise<T>): Promise<T>;
};

export async function logSymptom(args: Record<string, unknown>, ctx: Context) {
  const t = createT(ctx.locale);
  if (typeof args.text !== "string") return { forModel: { status: "invalid" } };
  if (isUrgent(args.text)) return { forModel: {}, urgent: true as const };
  if (!ctx.originalUtterance.includes(args.text.trim()) || !args.text.trim()) return { forModel: { status: "invalid" }, say: t("today.symptom.saveError") };
  const now = new Date();
  const result = draftSymptom({ text: args.text, onset: { kind: "not_sure" }, now, timeZone: ctx.timeZone }, t);
  if (result.kind === "urgent") return { forModel: {}, urgent: true as const };
  if (result.kind !== "draft") return { forModel: { status: "invalid" }, say: result.questions.join(" ") };
  if (!ctx.repos.symptoms) return { forModel: { status: "unavailable" } };
  const fields = [
    { label: t("today.symptom.words"), value: result.draft.description },
    { label: t("today.symptom.started"), value: t("today.onset.label.notSure") },
  ];
  const confirmed = await ctx.guard(ctx.confirm({ kind: "confirm", title: t("today.symptom.sheetCheck"), readback: fields.map((f) => `${f.label}: ${f.value}`).join(". "), fields }));
  if (!confirmed) return { forModel: { status: "cancelled" } };
  const repo = ctx.repos.symptoms;
  await ctx.commit((activeProfileId) => repo.record({ activeProfileId, draft: result.draft, now }));
  return { forModel: { status: "saved" }, say: t("today.symptom.saved") };
}

export async function addNote(_args: Record<string, unknown>, ctx: Pick<Context, "locale">) {
  return { forModel: { status: "unavailable" }, say: createT(ctx.locale)("agentExtra.noteUnavailable") };
}
