import {
  CandidateRecord,
  ConsultationReview,
  CRITICAL_FIELDS,
  type Evidence,
  MeasurementTaskProposal,
  type TranscriptRevision,
} from "@sva/contracts";
import type { z } from "zod";
import type { MessageKey } from "../i18n/messages";
import { createT, type TFunction } from "../i18n/t";
import { candidateRecord, type Verification } from "./medication";

const en = createT("en");

export type MeasurementProposal = z.infer<typeof MeasurementTaskProposal>;
export type MsField = (typeof CRITICAL_FIELDS.measurement_task)[number];
export const MS_FIELDS = CRITICAL_FIELDS.measurement_task;

export const MS_LABELS: Record<MsField, MessageKey> = { metric: "receipt.measurement.field.metric", frequency: "receipt.measurement.field.frequency", timing: "receipt.measurement.field.timing" };
export const MS_FREQ = { daily: "receipt.frequency.daily", twice_daily: "receipt.frequency.twice_daily", weekly: "receipt.frequency.weekly" } as const satisfies Record<string, MessageKey>;

// Raw form values; empty string means "not specified". There are deliberately
// no unit or target fields: they are never invented (SPEC 4.3).
export type MsForm = { metric: string; frequency: "" | keyof typeof MS_FREQ; timing: string };
export const EMPTY_MS: MsForm = { metric: "", frequency: "", timing: "" };

export function buildMeasurement(id: string, f: MsForm, evidence: Partial<Record<MsField, Evidence>>) {
  const v: Record<MsField, string | null> = { metric: f.metric.trim() || null, frequency: f.frequency || null, timing: f.timing.trim() || null };
  const fields = Object.fromEntries(
    MS_FIELDS.map((k) => [
      k,
      v[k] === null
        ? { status: "missing", origin: "user_edit", evidence: null, value: null }
        : { status: "present", origin: "user_edit", evidence: evidence[k] ?? null, value: v[k] },
    ]),
  );
  return MeasurementTaskProposal.safeParse({ id, kind: "measurement_task", uncertainty: [], ...fields });
}

// SPEC: weekly schedules need an explicit weekday, and the measurement
// contract has no weekday field, so weekly tasks stay pending.
export const WEEKLY_PENDING = "weekly measurement needs a weekday";

const EXPLAIN: [RegExp, MessageKey][] = [
  [/individually attested/, "receipt.blockers.attested"],
  [/missing critical field/, "receipt.blockers.msMissing"],
  [/weekly measurement/, "receipt.blockers.msWeekly"],
  [/ambiguous/, "receipt.blockers.ambiguous"],
  [/clinician-labeled|attributed to the clinician/, "receipt.blockers.clinicianLabeled"],
  [/quote does not match|different transcript revision|unknown segment/, "receipt.blockers.quoteMismatch"],
];

export const explainMeasurement = (msg: string, tr: TFunction = en) =>
  tr(EXPLAIN.find(([re]) => re.test(msg))?.[1] ?? "receipt.blockers.msFallback");

export function measurementBlockers(t: TranscriptRevision, p: MeasurementProposal, v: Verification | null, tr: TFunction = en): string[] {
  const out: string[] = [];
  for (const k of MS_FIELDS)
    if (p[k].status === "present" && !p[k].evidence) out.push(tr("receipt.blockers.selectWords", { field: tr(MS_LABELS[k]) }));
  if (p.frequency.value === "weekly") out.push(explainMeasurement(WEEKLY_PENDING, tr));
  const rec = candidateRecord(t, p, 1, v);
  if (rec.attribution !== "doctor")
    out.push(tr("receipt.blockers.labelDoctorConfirmed"));
  if (out.length || !v) return out;
  const r = CandidateRecord.safeParse(rec);
  if (!r.success) return [explainMeasurement(r.error.issues[0]?.message ?? "", tr)];
  const review = ConsultationReview.safeParse({ consultationId: t.consultationId, profileId: t.profileId, transcript: t, candidates: [rec] });
  if (!review.success) return [explainMeasurement(review.error.issues[0]?.message ?? "", tr)];
  return [];
}
