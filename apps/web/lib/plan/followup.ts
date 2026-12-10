import { CandidateRecord, ConsultationReview, CRITICAL_FIELDS, type Evidence, FollowUpProposal, type TranscriptRevision } from "@sva/contracts";
import type { z } from "zod";
import { addDays, isLocalDate } from "./dates";
import type { MessageKey } from "../i18n/messages";
import { createT, type TFunction } from "../i18n/t";
import { candidateRecord, type Verification } from "./medication";

const en = createT("en");

export type FollowUpProposal = z.infer<typeof FollowUpProposal>;
export type FuField = (typeof CRITICAL_FIELDS.follow_up)[number];
export const FU_FIELDS = CRITICAL_FIELDS.follow_up;

export const FU_LABELS: Record<FuField, MessageKey> = { date: "receipt.followUp.field.date", time: "receipt.followUp.field.time", facility: "receipt.followUp.field.facility" };

export type Relative = { amount: number; unit: "days" | "weeks" };

// Raw form values; empty string means "not specified".
export type FuForm = {
  mode: "relative" | "exact";
  amount: string;
  unit: Relative["unit"];
  consultationDate: string;
  exactDate: string;
  time: string;
  facility: string;
};

export const emptyFuForm = (consultationDate: string): FuForm => ({
  mode: "relative",
  amount: "",
  unit: "weeks",
  consultationDate,
  exactDate: "",
  time: "",
  facility: "",
});

export function relativeOf(f: FuForm): Relative | null {
  if (f.mode !== "relative" || !/^\d{1,3}$/.test(f.amount.trim())) return null;
  const amount = Number(f.amount.trim());
  return amount > 0 ? { amount, unit: f.unit } : null;
}

// Relative follow-ups count calendar days from the consultation date (SPEC 4.3).
export function resolveRelative(consultationDate: string, r: Relative): string {
  return addDays(consultationDate, r.unit === "weeks" ? r.amount * 7 : r.amount);
}

export function resolvedDate(f: FuForm): string | null {
  if (f.mode === "exact") return isLocalDate(f.exactDate) ? f.exactDate : null;
  const r = relativeOf(f);
  return r && isLocalDate(f.consultationDate) ? resolveRelative(f.consultationDate, r) : null;
}

export function buildFollowUp(id: string, f: FuForm, evidence: Partial<Record<FuField, Evidence>>) {
  const v: Record<FuField, string | null> = { date: resolvedDate(f), time: f.time.trim() || null, facility: f.facility.trim() || null };
  const fields = Object.fromEntries(
    FU_FIELDS.map((k) => [
      k,
      v[k] === null
        ? { status: "missing", origin: "user_edit", evidence: null, value: null }
        : { status: "present", origin: "user_edit", evidence: evidence[k] ?? null, value: v[k] },
    ]),
  );
  return FollowUpProposal.safeParse({ id, kind: "follow_up", uncertainty: [], ...fields });
}

const EXPLAIN: [RegExp, MessageKey][] = [
  [/individually attested/, "receipt.blockers.attested"],
  [/missing critical field/, "receipt.blockers.fuMissing"],
  [/ambiguous/, "receipt.blockers.ambiguous"],
  [/clinician-labeled|attributed to the clinician/, "receipt.blockers.clinicianLabeled"],
  [/quote does not match|different transcript revision|unknown segment/, "receipt.blockers.quoteMismatch"],
  [/relative date/, "receipt.blockers.fuRelativeDate"],
];

export const explainFollowUp = (msg: string, tr: TFunction = en) =>
  tr(EXPLAIN.find(([re]) => re.test(msg))?.[1] ?? "receipt.blockers.fuFallback");

export function followUpBlockers(t: TranscriptRevision, p: FollowUpProposal, v: Verification | null, tr: TFunction = en): string[] {
  const out: string[] = [];
  for (const k of FU_FIELDS)
    if (p[k].status === "present" && !p[k].evidence) out.push(tr("receipt.blockers.selectWords", { field: tr(FU_LABELS[k]) }));
  const rec = candidateRecord(t, p, 1, v);
  if (rec.attribution !== "doctor")
    out.push(tr("receipt.blockers.labelDoctorConfirmed"));
  if (out.length || !v) return out;
  const r = CandidateRecord.safeParse(rec);
  if (!r.success) return [explainFollowUp(r.error.issues[0]?.message ?? "", tr)];
  const review = ConsultationReview.safeParse({ consultationId: t.consultationId, profileId: t.profileId, transcript: t, candidates: [rec] });
  if (!review.success) return [explainFollowUp(review.error.issues[0]?.message ?? "", tr)];
  return [];
}
