import { createT } from "@/lib/i18n/t";
import { localDateIn } from "@/lib/plan/dates";
import { localTimeIn } from "@/lib/plan/occurrences";
import { draftObservation, KIND_UNITS } from "@/lib/plan/observation";
import type { RecordInput } from "@/lib/db/observations";

type ReadingContext = {
  locale: "en" | "hi" | "ml";
  timeZone: string;
  originalUtterance: string;
  repos: { observations: { record(input: RecordInput): Promise<unknown> } | null };
  guard<T>(work: Promise<T>): Promise<T>;
  confirm(card: { kind: "confirm"; title: string; readback: string; fields: { label: string; value: string }[] }): Promise<boolean>;
  commit<T>(write: (profileId: string) => Promise<T>): Promise<T>;
};

const kinds = {
  bp: ["bp", "today.measure.preset.bloodPressure"],
  sugar: ["sugar", "today.measure.preset.bloodSugar"],
  weight: ["weight", "today.measure.preset.weight"],
  temperature: ["temp", "today.measure.preset.temperature"],
  pulse: ["pulse", "today.measure.preset.pulse"],
  spo2: ["oxygen", "today.measure.preset.oxygen"],
} as const;

function spokenValue(value: string, utterance: string): boolean {
  const raw = value.trim();
  const pair = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(raw);
  const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = pair
    ? `${escaped(pair[1])}\\s*(?:/|over|ऊपर|മുകളിൽ)\\s*${escaped(pair[2])}`
    : escaped(raw);
  return new RegExp(`(?<![\\d.\\-])${pattern}(?![\\d.])`, "iu").test(utterance);
}

export async function recordReading(args: Record<string, unknown>, ctx: ReadingContext) {
  const t = createT(ctx.locale);
  if (typeof args.kind !== "string" || !Object.hasOwn(kinds, args.kind) || typeof args.value !== "string") {
    return { forModel: { status: "invalid" }, say: t("today.measure.saveError") };
  }
  if (!spokenValue(args.value, ctx.originalUtterance)) return { forModel: { status: "invalid" }, say: t("today.measure.saveError") };
  const [kind, label] = kinds[args.kind as keyof typeof kinds];
  const units: readonly string[] = KIND_UNITS[kind];
  const unit = typeof args.unit === "string" ? args.unit : units.length === 1 ? units[0] : "";
  if (!units.includes(unit)) return { forModel: { status: "unit_required", units }, say: t("agentExtra.chooseUnit") };
  if (!ctx.repos.observations) return { forModel: { status: "unavailable" }, say: t("today.measure.saveError") };
  const now = new Date();
  const date = localDateIn(now, ctx.timeZone);
  const time = localTimeIn(now, ctx.timeZone);
  const metric = t(label);
  const result = draftObservation({ metric, taskId: null, valueRaw: args.value, unit, unitOther: "", date, time, context: "", timeZone: ctx.timeZone }, now, t);
  if (!result.ok) return { forModel: { status: "invalid" }, say: t("today.measure.saveError") };
  const fields = [
    { label: t("today.measure.whatMeasured"), value: metric },
    { label: t("today.measure.valueAria"), value: args.value },
    { label: t("today.measure.unitAria"), value: unit },
    { label: t("today.measure.whenLabel"), value: `${date} ${time} (${ctx.timeZone})` },
  ];
  const confirmed = await ctx.guard(ctx.confirm({ kind: "confirm", title: t("today.measure.sheetCheck"), readback: fields.map((f) => `${f.label}: ${f.value}`).join(". "), fields }));
  if (!confirmed) return { forModel: { status: "cancelled" } };
  const repo = ctx.repos.observations;
  await ctx.commit((activeProfileId) => repo.record({ activeProfileId, draft: result.draft, now }));
  return { forModel: { status: "saved" }, say: t("today.measure.saved") };
}
