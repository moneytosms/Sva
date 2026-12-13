// Suggestions for the medication form from POST /api/extract (#13). The reply is
// untrusted: it is validated against the contract, and a candidate whose evidence
// does not match the exact current revision text is dropped. A suggestion only
// fills form values and their evidence; it never carries a method, checks or state.
import { ErrorEnvelope, type Evidence, evidenceProblem, ExtractRequest, ExtractResponse, type Proposal, QuestionMatchesRequest, QuestionMatchesResponse, proposalEvidence, type TranscriptRevision } from "@sva/contracts";
import { z } from "zod";
import { localDateIn } from "@/lib/plan/dates";
import { emptyFuForm, type FollowUpProposal, type FuField, type FuForm } from "@/lib/plan/followup";
import { EMPTY_FORM, type MedField, type MedForm, type MedicationProposal } from "@/lib/plan/medication";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, DeviceOnlyError, pendingProcessingMode } from "@/lib/processing/mode";
import { reasonOf, StaleSessionError } from "@/lib/session/session";
import { extractLocal } from "./rules";

export type ExtractPlace = "device" | "sva_server";

export type AdviceItem = { text: string; segmentId: string; quote: string };
export type ExtractedQuestion = { text: string; segmentId: string };
export type ExtractReviewResult = {
  place: ExtractPlace;
  candidates: Proposal[];
  advice: AdviceItem[];
  questions: ExtractedQuestion[];
  offTopicSegmentIds: string[];
  dropped: number;
  skipped: number[];
};

const AdviceItemSchema = z.strictObject({ text: z.string(), segmentId: z.string(), quote: z.string() });
const ExtractedQuestionSchema = z.strictObject({ text: z.string(), segmentId: z.string() });
const ExtraExtractSchema = z.object({
  advice: z.array(AdviceItemSchema).optional().default([]),
  questions: z.array(ExtractedQuestionSchema).optional().default([]),
  offTopicSegmentIds: z.array(z.string()).optional().default([]),
});

const DURATION_RE = /\b(?:for\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|fourteen|thirty)\s+(?:days?|weeks?|months?)|until\s+the\s+course\s+is\s+(?:complete|finished))\b/i;

export type Suggestion = {
  id: string;
  form: MedForm;
  evidence: Partial<Record<MedField, Evidence>>;
  ambiguous: { field: MedField; quote: string }[];
};
// skipped: 1-based paragraph numbers with words the rules did not use (UNSUPPORTED_PHRASE), e.g. text addressed to the app.
export type Checked = { place: ExtractPlace; suggestions: Suggestion[]; dropped: number; skipped: number[] };
// Follow-up suggestions (#72) fill the calendar-date form: the extractor already counted from the consultation date.
export type FuSuggestion = { id: string; form: FuForm; evidence: Partial<Record<FuField, Evidence>>; ambiguous: { field: FuField; quote: string }[] };
export type FuChecked = { place: ExtractPlace; suggestions: FuSuggestion[]; dropped: number; skipped: number[] };

export class ExtractUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractUnavailable";
  }
}

// English and native-script Malayalam/Hindi rules run whatever the locale tag says; romanized code-mix follows the tag.
export function extractRequest(t: TranscriptRevision, sessionId: string, consultationAt: string, timezone: string): z.infer<typeof ExtractRequest> {
  return ExtractRequest.parse({
    sessionId,
    revision: t.revision,
    locale: t.locale,
    segments: t.segments,
    sessionLocalDate: localDateIn(consultationAt, timezone),
    timezone,
  });
}

export function prefill(p: MedicationProposal): Suggestion {
  const form: MedForm = { ...EMPTY_FORM };
  const evidence: Partial<Record<MedField, Evidence>> = {};
  const ambiguous: Suggestion["ambiguous"] = [];
  for (const k of ["name", "strength", "dose", "frequency", "weekday", "mealTiming", "explicitTimes", "startDate"] as const) {
    const f = p[k];
    if (f.status === "ambiguous" && f.evidence) ambiguous.push({ field: k, quote: f.evidence.quote });
    if (f.status === "present" && f.evidence) evidence[k] = f.evidence;
  }
  // A suggestion shows only what the transcript said: no default unit next to an empty amount.
  if (!p.strength.value) form.strengthUnit = "";
  if (!p.dose.value) form.doseUnit = "";
  if (p.name.value) form.name = p.name.value;
  if (p.strength.value) Object.assign(form, { strengthValue: String(p.strength.value.value), strengthUnit: p.strength.value.unit });
  if (p.dose.value) Object.assign(form, { doseValue: String(p.dose.value.value), doseUnit: p.dose.value.unit });
  if (p.frequency.value) form.frequency = p.frequency.value;
  if (p.weekday.value) form.weekday = p.weekday.value;
  if (p.mealTiming.value) Object.assign(form, { mealRelation: p.mealTiming.value.relation, meal: p.mealTiming.value.meal });
  if (p.explicitTimes.value) form.times = p.explicitTimes.value.join(", ");
  if (p.startDate.value) form.startDate = p.startDate.value;
  return { id: p.id, form, evidence, ambiguous };
}

export function prefillFollowUp(p: FollowUpProposal, consultationDate: string): FuSuggestion {
  const form: FuForm = { ...emptyFuForm(consultationDate), mode: "exact" };
  const evidence: Partial<Record<FuField, Evidence>> = {};
  const ambiguous: FuSuggestion["ambiguous"] = [];
  for (const k of ["date", "time", "facility"] as const) {
    const f = p[k];
    if (f.status === "ambiguous" && f.evidence) ambiguous.push({ field: k, quote: f.evidence.quote });
    if (f.status === "present" && f.evidence) evidence[k] = f.evidence;
  }
  if (p.date.value) form.exactDate = p.date.value;
  if (p.time.value) form.time = p.time.value;
  if (p.facility.value) form.facility = p.facility.value;
  return { id: p.id, form, evidence, ambiguous };
}

export function extractDurationHint(p: MedicationProposal, t: TranscriptRevision): string | null {
  const segIds = new Set(proposalEvidence(p).map((e) => e.segmentId));
  for (const seg of t.segments) {
    if (segIds.size > 0 && !segIds.has(seg.id)) continue;
    const match = DURATION_RE.exec(seg.text);
    if (match) return match[0];
  }
  return null;
}

function parseExtractPayload(t: TranscriptRevision, json: unknown) {
  let baseJson = json;
  let extra: z.infer<typeof ExtraExtractSchema> = { advice: [], questions: [], offTopicSegmentIds: [] };
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const raw = json as Record<string, unknown>;
    if ("advice" in raw || "questions" in raw || "offTopicSegmentIds" in raw) {
      const parsedExtra = ExtraExtractSchema.safeParse({
        advice: raw.advice,
        questions: raw.questions,
        offTopicSegmentIds: raw.offTopicSegmentIds,
      });
      if (!parsedExtra.success) throw new ExtractUnavailable("The suggestion service sent an unexpected reply.");
      extra = parsedExtra.data;
      const copy = { ...raw };
      delete copy.advice;
      delete copy.questions;
      delete copy.offTopicSegmentIds;
      baseJson = copy;
    }
  }
  const r = ExtractResponse.safeParse(baseJson);
  if (!r.success) throw new ExtractUnavailable("The suggestion service sent an unexpected reply.");
  const texts = new Map(t.segments.map((s) => [s.id, s.text]));
  const advice = extra.advice.filter((a) => {
    const segText = texts.get(a.segmentId);
    return segText !== undefined && a.quote.trim().length > 0 && segText.includes(a.quote);
  });
  const questions = extra.questions.filter((q) => texts.has(q.segmentId) && q.text.trim().length > 0);
  const offTopicSegmentIds = extra.offTopicSegmentIds.filter((id) => texts.has(id));
  return { data: r.data, texts, advice, questions, offTopicSegmentIds };
}

// Throws if the reply breaks the contract; keeps one kind and drops candidates with stale or mismatched evidence.
function checked<K extends "medication" | "follow_up">(t: TranscriptRevision, json: unknown, kind: K) {
  const { data, texts } = parseExtractPayload(t, json);
  const all = data.candidates.filter((c): c is Extract<(typeof data.candidates)[number], { kind: K }> => c.kind === kind);
  const ok = all.filter((c) => data.revision === t.revision && proposalEvidence(c).every((e) => evidenceProblem(e, t.revision, texts) === null));
  const order = new Map(t.segments.map((s, i) => [s.id, i + 1]));
  const skipped = [...new Set(data.warnings.flatMap((w) => (w.code === "UNSUPPORTED_PHRASE" && w.segmentId && order.has(w.segmentId) ? [order.get(w.segmentId)!] : [])))].sort((a, b) => a - b);
  return { ok, dropped: all.length - ok.length, skipped };
}

export function checkReview(t: TranscriptRevision, json: unknown): Omit<ExtractReviewResult, "place"> {
  const { data, texts, advice, questions, offTopicSegmentIds } = parseExtractPayload(t, json);
  const all = data.candidates;
  const candidates = all.filter((c) => data.revision === t.revision && proposalEvidence(c).every((e) => evidenceProblem(e, t.revision, texts) === null));
  const order = new Map(t.segments.map((s, i) => [s.id, i + 1]));
  const skipped = [...new Set(data.warnings.flatMap((w) => (w.code === "UNSUPPORTED_PHRASE" && w.segmentId && order.has(w.segmentId) ? [order.get(w.segmentId)!] : [])))].sort((a, b) => a - b);
  return { candidates, advice, questions, offTopicSegmentIds, dropped: all.length - candidates.length, skipped };
}

export function checkResponse(t: TranscriptRevision, json: unknown): Omit<Checked, "place"> {
  const { ok, dropped, skipped } = checked(t, json, "medication");
  return { suggestions: ok.map(prefill), dropped, skipped };
}

export function checkFollowUps(t: TranscriptRevision, json: unknown, consultationDate: string): Omit<FuChecked, "place"> {
  const { ok, dropped, skipped } = checked(t, json, "follow_up");
  return { suggestions: ok.map((p) => prefillFollowUp(p, consultationDate)), dropped, skipped };
}

export type ExtractOptions = { sessionId: string; consultationAt: string; timezone: string; signal: AbortSignal };

// Session invalidation carries a string reason, unlike an ordinary fetch abort.
// Reject late work with the same typed error as SessionManager.guard.
function checkActive(signal: AbortSignal): void {
  if (!signal.aborted) return;
  const reason = reasonOf(signal);
  if (reason !== "unknown") throw new StaleSessionError(reason);
  signal.throwIfAborted();
}

export async function suggestMedications(t: TranscriptRevision, opts: ExtractOptions): Promise<Checked> {
  const { response, place } = await requestExtractAt(t, opts);
  checkActive(opts.signal);
  const checked = { ...checkResponse(t, response), place };
  // Never transmit locally handled passages for an optional server ranking.
  if (place === "device" || checked.suggestions.length < 2) return checked;

  // Rank only passages that already produced evidence-validated suggestions.
  // The model does not supply field values or resolve which medicine to review.
  const passages = checked.suggestions.map(({ evidence }) => {
    const source = evidence.name ?? evidence.strength;
    return t.segments.find(({ id }) => id === source?.segmentId)?.text ?? "";
  });
  if (new Set(passages).size < 2) return checked;
  const query = QuestionMatchesRequest.safeParse({
    questions: [{
      text: "Which passage gives an instruction to take a medicine with its dose and schedule?",
      candidates: passages.map((_, index) => index),
    }],
    passages,
  });
  if (!query.success) return checked;
  try {
    const response = await fetch(apiUrl("/api/question-matches"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(query.data),
      signal: AbortSignal.any([opts.signal, AbortSignal.timeout(3000)]),
    });
    checkActive(opts.signal);
    if (!response.ok) return checked;
    const rank = QuestionMatchesResponse.safeParse(await response.json());
    checkActive(opts.signal);
    if (!rank.success || rank.data.matches.length !== 1) return checked;
    const [index] = rank.data.matches;
    if (index === null || index <= 0 || index >= checked.suggestions.length) return checked;
    return {
      ...checked,
      suggestions: [checked.suggestions[index], ...checked.suggestions.filter((_, i) => i !== index)],
    };
  } catch {
    checkActive(opts.signal);
    return checked;
  }
}

export async function suggestFollowUps(t: TranscriptRevision, opts: ExtractOptions): Promise<FuChecked> {
  const { response, place } = await requestExtractAt(t, opts);
  checkActive(opts.signal);
  return { ...checkFollowUps(t, response, localDateIn(opts.consultationAt, opts.timezone)), place };
}

export async function extractReview(t: TranscriptRevision, opts: ExtractOptions): Promise<ExtractReviewResult> {
  const { response, place } = await requestExtractAt(t, opts);
  checkActive(opts.signal);
  return { ...checkReview(t, response), place };
}

export async function requestExtract(t: TranscriptRevision, opts: ExtractOptions): Promise<unknown> {
  return (await requestExtractAt(t, opts)).response;
}

export async function requestExtractAt(t: TranscriptRevision, opts: ExtractOptions): Promise<{ response: unknown; place: ExtractPlace }> {
  const pending = pendingProcessingMode();
  if (pending) await pending;
  checkActive(opts.signal);
  let request: ReturnType<typeof extractRequest>;
  try {
    request = extractRequest(t, opts.sessionId, opts.consultationAt, opts.timezone);
  } catch {
    throw new ExtractUnavailable("Suggestions are unavailable right now.");
  }
  const local = () => ({ response: extractLocal(request), place: "device" as const });
  if (currentMode() === "device_only") return local();

  let res: Response;
  try {
    res = await fetch(apiUrl("/api/extract"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: opts.signal,
    });
  } catch (error) {
    // Preserve fetch's AbortError even for a session carrying a string abort reason.
    if (opts.signal.aborted && error instanceof Error && error.name === "AbortError") throw error;
    checkActive(opts.signal);
    if (error instanceof TypeError || error instanceof DeviceOnlyError) return local();
    throw new ExtractUnavailable("Suggestions are unavailable right now.");
  }
  const response: unknown = await res.json().catch(() => null);
  checkActive(opts.signal);
  if (!res.ok) {
    const envelope = ErrorEnvelope.safeParse(response);
    if (envelope.success && ["PROVIDER_UNAVAILABLE", "PROVIDER_TIMEOUT"].includes(envelope.data.error.code)) return local();
    throw new ExtractUnavailable("Suggestions are unavailable right now.");
  }
  return { response, place: "sva_server" };
}
