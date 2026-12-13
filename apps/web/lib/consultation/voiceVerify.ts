// Voice verification (AG-06): walks a person through every critical field of each
// medicine proposal, then activates it through the same command the visit review
// uses. Yes/no is decided here, on the device; no model is ever asked, and model
// confidence or extraction alone never counts as a confirmation.
import { CandidateRecord, type Evidence, type MedicationProposal as Proposal, type TranscriptRevision, type TranscriptSegment } from "@sva/contracts";
import type { z } from "zod";
import { normalizeCommand } from "@/lib/ayu/visitWalkthrough";
import { registerFastPath, registerTool } from "@/lib/agent/registry";
import { DEFAULT_REMINDER, slotsFor } from "@/lib/plan/occurrences";
import { fmtQty } from "@/lib/plan/format";
import {
  buildProposal,
  candidateRecord,
  explain,
  fieldLabel,
  type MedField,
  MED_FIELDS,
  type MedForm,
  type Method,
  rebaseEvidence,
} from "@/lib/plan/medication";
import { readbackTemplate, type ReadbackLocale } from "@/lib/plan/readback";
import { createT, type TFunction } from "@/lib/i18n/t";
import type { MedicationPlan } from "@/lib/db/plans";
import { prefill } from "./extract";

type MedicationProposal = z.infer<typeof Proposal>;

export type VerifyStep = "speaker" | MedField | "notSaid" | "method" | "methodRx";
export type VerifyProblem = "unreadable" | "needed" | "speaker" | "save";

export type VerifyView =
  | {
      kind: "ask";
      step: VerifyStep;
      /** True while waiting for the person's own value. */
      editing: boolean;
      form: MedForm;
      quote: string;
      speaker: "doctor" | "patient" | "unknown";
      /** Fields covered by a "not said" step. */
      missing: MedField[];
      index: number;
      total: number;
      problem: VerifyProblem | null;
      reason: string | null;
      busy: boolean;
    }
  | { kind: "done"; added: { name: string; times: string[] }[]; left: number };

export type VerifyDeps = {
  /** Saves a new transcript revision with these paragraphs labeled Doctor by the person. */
  labelDoctor: (transcript: TranscriptRevision, segmentIds: string[]) => Promise<TranscriptRevision>;
  /** The one activation path: PlanRepository.applyMedication inside session.commit. */
  apply: (record: CandidateRecord, transcript: TranscriptRevision) => Promise<MedicationPlan>;
  now?: () => Date;
};

const REQUIRED: MedField[] = ["name", "dose", "frequency"];

function hasValue(f: MedForm, k: MedField): boolean {
  switch (k) {
    case "name": return !!f.name.trim();
    case "strength": return !!f.strengthValue;
    case "dose": return !!f.doseValue;
    case "frequency": return !!f.frequency;
    case "weekday": return !!f.weekday;
    case "mealTiming": return !!(f.mealRelation && f.meal);
    case "explicitTimes": return !!f.times.trim();
    case "startDate": return !!f.startDate;
  }
}

export const timesOf = (f: MedForm) => f.times.split(/[,\s]+/).filter(Boolean);

function needed(f: MedForm, k: MedField): boolean {
  if (REQUIRED.includes(k)) return true;
  if (k === "weekday") return f.frequency === "weekly";
  // Twice a day needs two clock times, and every medicine needs some timing.
  if (k === "explicitTimes") return f.frequency === "twice_daily" || !(f.mealRelation && f.meal);
  return false;
}

type Item = {
  proposal: MedicationProposal;
  form: MedForm;
  evidence: Partial<Record<MedField, Evidence>>;
  ambiguous: Set<MedField>;
  attested: Set<MedField>;
};

function item(proposal: MedicationProposal): Item {
  const s = prefill(proposal);
  return { proposal, form: { ...s.form }, evidence: { ...s.evidence }, ambiguous: new Set(s.ambiguous.map((a) => a.field)), attested: new Set() };
}

export class VoiceVerify {
  private items: Item[];
  private at = 0;
  private editing = false;
  private rxQuestion = false;
  private problem: VerifyProblem | null = null;
  private reason: string | null = null;
  private busy = false;
  private added: { name: string; times: string[] }[] = [];
  private left = 0;
  private listeners = new Set<() => void>();
  private snapshot: VerifyView;

  constructor(private transcript: TranscriptRevision, proposals: MedicationProposal[], private readonly deps: VerifyDeps) {
    this.items = proposals.map(item);
    this.enter();
    this.snapshot = this.compute();
  }

  /** Language of the quoted words. */
  get locale() { return this.transcript.locale; }

  view = (): VerifyView => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private emit() {
    this.snapshot = this.compute();
    for (const listener of this.listeners) listener();
  }

  private segments(it: Item): TranscriptSegment[] {
    const ids = new Set(Object.values(it.evidence).map((e) => e.segmentId));
    return this.transcript.segments.filter((s) => ids.has(s.id));
  }

  private unlabeled(it: Item) {
    return this.segments(it).filter((s) => s.speaker !== "doctor" || s.attributionSource !== "user_labeled");
  }

  private missingOptional(it: Item) {
    return MED_FIELDS.filter((k) => !it.attested.has(k) && !needed(it.form, k) && !hasValue(it.form, k) && !it.ambiguous.has(k));
  }

  private step(it: Item): VerifyStep {
    if (this.unlabeled(it).length) return "speaker";
    const next = MED_FIELDS.find((k) => !it.attested.has(k) && (needed(it.form, k) || hasValue(it.form, k) || it.ambiguous.has(k)));
    if (next) return next;
    if (this.missingOptional(it).length) return "notSaid";
    return this.rxQuestion ? "methodRx" : "method";
  }

  // Prepares the next question. Required or unclear values go straight to asking;
  // twice a day gets the app's default reminder times as an offer to confirm.
  private enter() {
    const it = this.items[this.at];
    if (!it) return;
    const step = this.step(it);
    if (step === "explicitTimes" && !it.form.times && it.form.frequency === "twice_daily") {
      it.form.times = `${DEFAULT_REMINDER.breakfast}, ${DEFAULT_REMINDER.dinner}`;
    }
    const field = MED_FIELDS.find((k) => k === step);
    this.editing = !!field && (it.ambiguous.has(field) || !hasValue(it.form, field));
  }

  private compute(): VerifyView {
    const it = this.items[this.at];
    if (!it) return { kind: "done", added: this.added, left: this.left };
    const step = this.step(it);
    const missing = step === "notSaid" ? this.missingOptional(it) : [];
    // Count of questions for this medicine: asked fields, one "not said" group, and the method.
    const asked = MED_FIELDS.filter((k) => needed(it.form, k) || hasValue(it.form, k) || it.ambiguous.has(k));
    const total = asked.length + (asked.length < MED_FIELDS.length ? 1 : 0) + 1;
    const index = step === "speaker" ? 1
      : step === "method" || step === "methodRx" ? total
      : step === "notSaid" ? total - 1
      : asked.indexOf(step) + 1;
    const field = MED_FIELDS.find((k) => k === step);
    const evidence = (field && it.evidence[field]) ?? it.evidence.name ?? Object.values(it.evidence)[0] ?? null;
    const segment = this.transcript.segments.find((s) => s.id === evidence?.segmentId);
    return {
      kind: "ask",
      step,
      editing: this.editing,
      form: { ...it.form },
      // Whole paragraphs, and every one being attributed: nobody vouches for words they were not shown.
      quote: step === "speaker" ? this.unlabeled(it).map((s) => s.text).join(" ") : (segment?.text ?? ""),
      speaker: segment?.attributionSource === "user_labeled" ? segment.speaker : "unknown",
      missing,
      index,
      total,
      problem: this.problem,
      reason: this.reason,
      busy: this.busy,
    };
  }

  private advance() {
    this.problem = null;
    this.reason = null;
    this.enter();
    this.emit();
  }

  private nextItem() {
    this.at++;
    this.rxQuestion = false;
    this.advance();
  }

  private confirm(it: Item, fields: MedField[]) {
    for (const k of fields) it.attested.add(k);
    this.advance();
  }

  async yes(): Promise<void> {
    const it = this.items[this.at];
    if (!it || this.busy || this.editing) return;
    const step = this.step(it);
    if (step === "speaker") return this.label(it);
    if (step === "method") return this.activate(it, "clinician_confirmed");
    if (step === "methodRx") return this.activate(it, "prescription_checked");
    if (step === "notSaid") return this.confirm(it, this.missingOptional(it));
    this.confirm(it, [step]);
  }

  no(): void {
    const it = this.items[this.at];
    if (!it || this.busy || this.editing) return;
    const step = this.step(it);
    if (step === "method") {
      this.rxQuestion = true;
      return this.advance();
    }
    // Not the doctor, or not checked anywhere: it cannot become a medicine now.
    if (step === "speaker" || step === "methodRx") return this.later();
    // "No" to the not-said group: ask for the first of them.
    if (step === "notSaid") {
      const [first] = this.missingOptional(it);
      it.ambiguous.add(first);
    }
    this.editing = true;
    this.problem = null;
    this.emit();
  }

  edit(): void {
    const it = this.items[this.at];
    if (!it || this.busy) return;
    if (!MED_FIELDS.some((k) => k === this.step(it)) && this.step(it) !== "notSaid") return;
    if (this.step(it) === "notSaid") return this.no();
    this.editing = true;
    this.emit();
  }

  /** The person's own value for the current field. Stored as a user edit, with no source quote. */
  correct(text: string): void {
    const it = this.items[this.at];
    if (!it || this.busy || !this.editing) return;
    const field = MED_FIELDS.find((k) => k === this.step(it));
    if (!field) return;
    const patch = parseValue(field, text);
    const next = patch && { ...it.form, ...patch };
    if (!next || (!hasValue(next, field) && needed(next, field))) {
      this.problem = next ? "needed" : "unreadable";
      return this.emit();
    }
    if (field === "explicitTimes" && next.times && timesOf(next).length !== (next.frequency === "twice_daily" ? 2 : 1)) {
      this.problem = "unreadable";
      return this.emit();
    }
    // The number of times depends on how often: ask for them again.
    if (field === "frequency" && next.frequency !== it.form.frequency) it.attested.delete("explicitTimes");
    it.form = next;
    delete it.evidence[field];
    it.ambiguous.delete(field);
    this.confirm(it, [field]);
  }

  later(): void {
    if (!this.items[this.at] || this.busy) return;
    this.left++;
    this.nextItem();
  }

  private async label(it: Item) {
    this.busy = true;
    this.emit();
    try {
      const next = await this.deps.labelDoctor(this.transcript, this.unlabeled(it).map((s) => s.id));
      this.transcript = next;
      for (const each of this.items) each.evidence = rebaseEvidence(each.evidence, next);
      this.busy = false;
      this.advance();
    } catch {
      this.busy = false;
      this.problem = "speaker";
      this.emit();
    }
  }

  private async activate(it: Item, method: Method) {
    const built = buildProposal(it.proposal.id, it.form, it.evidence);
    if (!built.success || MED_FIELDS.some((k) => !it.attested.has(k))) {
      this.problem = "save";
      return this.emit();
    }
    const record = candidateRecord(this.transcript, built.data, 1, {
      method,
      verifiedAt: (this.deps.now?.() ?? new Date()).toISOString(),
      attestedFields: [...it.attested],
    });
    const checked = CandidateRecord.safeParse(record);
    if (!checked.success) return this.fail(checked.error.issues[0]?.message ?? "");
    this.busy = true;
    this.emit();
    try {
      const plan = await this.deps.apply(record, this.transcript);
      this.added.push({ name: plan.nameRaw, times: reminderTimes(plan) });
      this.busy = false;
      this.nextItem();
    } catch (error) {
      this.busy = false;
      this.fail(error instanceof Error ? error.message : "");
    }
  }

  private fail(reason: string) {
    this.problem = "save";
    this.reason = reason;
    this.emit();
  }

  /** A spoken or typed yes, no or value. Other words change nothing. */
  async hear(text: string): Promise<void> {
    const view = this.snapshot;
    if (view.kind !== "ask") return;
    const answer = yesNo(text);
    if (view.editing) {
      if (!answer) this.correct(text);
    } else if (answer === "yes") await this.yes();
    else if (answer === "no") this.no();
  }
}

// The same slot rule the Today screen and reminders use; never chosen by a model.
export function reminderTimes(plan: MedicationPlan): string[] {
  return slotsFor(plan).map(({ medicalTime }) => medicalTime ?? DEFAULT_REMINDER[plan.mealTiming!.meal]);
}

const YES = ["yes", "yeah", "yes it is", "correct", "that's right", "right", "ok", "okay", "haan", "ha", "haa", "ji haan", "sahi hai", "हाँ", "हां", "जी हाँ", "सही है", "ശരി", "അതെ", "ശരിയാണ്", "shari", "sheri", "athe"];
const NO = ["no", "nope", "wrong", "not right", "that's wrong", "nahi", "nahin", "galat", "नहीं", "गलत", "അല്ല", "ഇല്ല", "തെറ്റ്", "alla", "illa"];

// Whole phrases only: "no, not today" or "yes and also" are never a confirmation.
export function yesNo(text: string): "yes" | "no" | null {
  const said = normalizeCommand(text);
  if (YES.some((w) => normalizeCommand(w) === said)) return "yes";
  if (NO.some((w) => normalizeCommand(w) === said)) return "no";
  return null;
}

const NONE = /^(none|not given|nothing|not said|no time)$/i;
const NUMBERS: Record<string, string> = { half: "0.5", one: "1", two: "2", three: "3", four: "4", five: "5" };
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function quantity(text: string, fallbackUnit: string): { value: string; unit: string } | null {
  const m = /^(\d+(?:\.\d+)?|half|one|two|three|four|five)\s*([\p{L}%][\p{L}\p{M} ./%]*)?$/iu.exec(text);
  if (!m) return null;
  const value = NUMBERS[m[1].toLowerCase()] ?? m[1];
  return Number(value) > 0 ? { value, unit: m[2]?.trim() || fallbackUnit } : null;
}

function clock(text: string): string | null {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/i.exec(text.trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3].toLowerCase().startsWith("p") ? 12 : 0);
  } else if (m[2] === undefined) return null; // a bare "8" could be morning or night
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}

/** Reads a corrected value. Null means it was not understood; nothing is guessed. */
export function parseValue(field: MedField, raw: string): Partial<MedForm> | null {
  const text = raw.normalize("NFC").trim().replace(/[.!?।]+$/u, "").trim();
  if (!text) return null;
  const none = NONE.test(text);
  const low = text.toLowerCase();
  switch (field) {
    case "name":
      return none || text.length > 200 ? null : { name: text };
    case "strength": {
      if (none) return { strengthValue: "", strengthUnit: "" };
      const q = quantity(text, "mg");
      return q && { strengthValue: q.value, strengthUnit: q.unit };
    }
    case "dose": {
      const q = quantity(text, "tablet");
      return q && { doseValue: q.value, doseUnit: q.unit };
    }
    case "frequency":
      if (/^(twice_daily|twice( a day| daily)?|two times( a day)?|दिन में दो बार|ദിവസം രണ്ടു നേരം)$/u.test(low)) return { frequency: "twice_daily" };
      if (/^(daily|once( a day| daily)?|every day|रोज़|दिन में एक बार|ദിവസവും)$/u.test(low)) return { frequency: "daily" };
      if (/^(weekly|once a week|every week|हफ़्ते में एक बार|ആഴ്ചയിൽ ഒരിക്കൽ)$/u.test(low)) return { frequency: "weekly" };
      return null;
    case "weekday": {
      if (none) return { weekday: "" };
      const day = WEEKDAYS.find((d) => low === d || (low.startsWith(d) && low.endsWith("day")));
      return day ? { weekday: day } : null;
    }
    case "mealTiming": {
      if (none) return { mealRelation: "", meal: "" };
      const m = /^(before|after|with)\s+(breakfast|lunch|dinner|food|meals?)$/.exec(low);
      if (!m) return null;
      return { mealRelation: m[1] as MedForm["mealRelation"], meal: (m[2].startsWith("meal") ? "food" : m[2]) as MedForm["meal"] };
    }
    case "explicitTimes": {
      if (none) return { times: "" };
      const times = low.split(/\s*(?:,|\band\b)\s*/).filter(Boolean).map(clock);
      return times.length && times.every((x): x is string => !!x) ? { times: times.join(", ") } : null;
    }
    case "startDate":
      if (none) return { startDate: "" };
      return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? { startDate: text } : null;
  }
}

export function formatTime(hhmm: string, locale: ReadbackLocale): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(Date.UTC(2000, 0, 1, h, m));
}

function shownValue(field: MedField, f: MedForm, locale: ReadbackLocale): string | null {
  const words = readbackTemplate(locale);
  switch (field) {
    case "name": return f.name || null;
    case "strength": return f.strengthValue ? fmtQty({ value: Number(f.strengthValue), unit: f.strengthUnit }) : null;
    case "dose": return f.doseValue ? fmtQty({ value: Number(f.doseValue), unit: f.doseUnit }) : null;
    case "frequency": return f.frequency ? words.freq[f.frequency] : null;
    case "weekday": return f.weekday ? words.day[f.weekday] : null;
    case "mealTiming": return f.mealRelation && f.meal ? words.meal({ relation: f.mealRelation, meal: f.meal }) : null;
    case "explicitTimes": return f.times ? timesOf(f).map((x) => formatTime(x, locale)).join(", ") : null;
    case "startDate": return f.startDate || null;
  }
}

export type VerifyText = { title: string; value: string | null; question: string; problem: string | null };

/** Words for the card and for Ayu's voice, so both say the same thing. */
export function verifyText(view: VerifyView, t: TFunction, locale: ReadbackLocale): VerifyText {
  if (view.kind === "done") {
    const added = view.added.map(({ name, times }) =>
      t("consultation.voiceVerify.added", { name, times: times.map((x) => formatTime(x, locale)).join(", ") }));
    const rest = view.left ? [t("consultation.voiceVerify.left", { count: view.left })] : [];
    const end = view.added.length ? [t("consultation.voiceVerify.noEndDate")] : [];
    return { title: t("consultation.voiceVerify.doneTitle"), value: null, question: [...added, ...rest, ...end].join(" "), problem: null };
  }
  const problem = view.problem === "save" ? (view.reason ? explain(view.reason, t) : t("receipt.common.couldntSave"))
    : view.problem ? t(`consultation.voiceVerify.problem.${view.problem}`) : null;
  const { step, form } = view;
  if (step === "speaker" || step === "method" || step === "methodRx") {
    return { title: form.name, value: null, question: t(`consultation.voiceVerify.ask.${step}`), problem };
  }
  if (step === "notSaid") {
    return { title: t("consultation.voiceVerify.notSaid"), value: view.missing.map((k) => fieldLabel(k, t)).join(", "), question: t("consultation.voiceVerify.ask.right"), problem };
  }
  const title = fieldLabel(step, t);
  const value = shownValue(step, form, locale);
  if (view.editing) return { title, value: null, question: t("consultation.voiceVerify.ask.what"), problem };
  const suggested = step === "explicitTimes" && form.frequency === "twice_daily";
  return { title, value, question: t(suggested ? "consultation.voiceVerify.ask.times" : "consultation.voiceVerify.ask.right"), problem };
}

export function spokenText(view: VerifyView, t: TFunction, locale: ReadbackLocale): string {
  const words = verifyText(view, t, locale);
  if (view.kind === "done") return words.question;
  const quote = view.index === 1 && view.quote ? t(`consultation.voiceVerify.heard.${view.speaker}`, { quote: view.quote }) : "";
  const field = view.step === "speaker" || view.step === "method" || view.step === "methodRx" ? "" : words.value ? `${words.title}: ${words.value}.` : `${words.title}.`;
  return [words.problem, quote, field, words.question].filter(Boolean).join(" ").slice(0, 500);
}

// The card on screen, so speech heard by the agent loop reaches it.
let active: VoiceVerify | null = null;

export function setActiveVerify(next: VoiceVerify | null) {
  active = next;
}

// Is this utterance an answer to the question on screen?
function answers(said: string): boolean {
  const view = active?.view();
  if (view?.kind !== "ask") return false;
  if (yesNo(said)) return true;
  const field = MED_FIELDS.find((k) => k === view.step);
  return view.editing && !!field && !!parseValue(field, said);
}

// Deterministic: a yes, no or value is recognised on the device, before any model.
registerFastPath((_normalized, _locale, original) =>
  answers(original) ? { id: "verify", name: "confirm_field", args: { proposalId: "current", field: "name", answer: yesNo(original) ?? "no" } } : null);

/**
 * The `confirm_field` agent tool. It reads only the person's own words: the
 * arguments are ignored, so a model can never answer on their behalf.
 */
registerTool("confirm_field", async (_args, ctx) => {
  if (!active || !answers(ctx.originalUtterance)) return { forModel: { ok: false, reason: "no_answer_from_person" } };
  const controller = active;
  await controller.hear(ctx.originalUtterance);
  const view = controller.view();
  return {
    forModel: { ok: true, next: view.kind === "ask" ? view.step : "done" },
    card: { kind: "proposal", proposalId: "current", fields: [] },
    say: spokenText(view, createT(ctx.locale), `${ctx.locale}-IN`),
  };
}, { write: true });
