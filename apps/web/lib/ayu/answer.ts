// Turns a typed intent into Ayu's answer from the active profile's verified
// records (#19). Pure and read-only: `loadRecords` only calls list/read
// methods, and `answer` never touches storage. Captions are always shown; the
// spoken text is the same words, shortened only to fit the speech limit.
import type { IntentResult } from "@sva/contracts";
import { cpLen } from "@sva/contracts";
import type { ConsultationDraft, StoredRevision } from "@/lib/consultation/model";
import type { ConsultationRepository } from "@/lib/db/consultations";
import type { DoseRepository } from "@/lib/db/doses";
import type { FollowUp, MeasurementTask, MedicationPlan, PlanRepository } from "@/lib/db/plans";
import { fmtDateLong, localDateIn } from "@/lib/plan/dates";
import { fmtDay, fmtFreq, fmtMeal, fmtQty } from "@/lib/plan/format";
import { type DoseReport, type DoseSnooze, type DoseState, localTimeIn, type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";
import { type AnswerLocale, HI, ML, type Words } from "./answers.i18n";

export const MAX_SPOKEN_CHARS = 500;

export type Records = {
  profileId: string;
  plans: MedicationPlan[];
  reports: DoseReport[];
  prefs: Record<string, string>;
  snoozes: DoseSnooze[];
  followUps: FollowUp[];
  tasks: MeasurementTask[];
  // Retained consultation drafts with their latest revision (null if it could not be read).
  drafts: { draft: ConsultationDraft; latest: StoredRevision | null }[];
};

export type DoseLine = { id: string; medicine: string; when: string; state: string };

// One consultation the profile has a record of: a retained draft, or one known
// only from instructions applied from it (session-only transcript, not kept).
// `applied` means `date` is the day its instructions were applied, not a stated consultation date.
export type Consult = { id: string; label: string; date: string; time: string | null; at: string; kept: boolean; applied: boolean };

export type VerifiedItem = { id: string; title: string; detail: string; quotes: string[] };

export type Answer =
  | { kind: "today"; caption: string; spoken: string; lines: DoseLine[] }
  | { kind: "follow_up"; caption: string; spoken: string; quotes: string[] }
  | {
      kind: "consultation";
      caption: string;
      spoken: string;
      consultationId: string;
      verified: VerifiedItem[];
      // Doctor-labeled lines of the latest revision, exactly as stored; null when the transcript was not kept.
      heard: string[] | null;
      more: number;
    }
  | { kind: "choose"; caption: string; spoken: string; options: Consult[] }
  | { kind: "refusal"; caption: string; spoken: string }
  | { kind: "clarify"; caption: string; spoken: string }
  | { kind: "urgent" };

export const SUPPORTED = ["What is due today?", "When is my next follow-up?", "What did the doctor say?"] as const;

const STATE_WORDS: Record<DoseState, string> = {
  upcoming: "upcoming",
  due: "due now",
  snoozed: "snoozed",
  not_reported: "not reported",
  taken: "reported taken",
  skipped: "reported skipped",
};

const DOSE_CHANGE =
  "I can read your verified care plan, but I can't change a dose or stop a medicine. A change needs your doctor and a verified prescription. Please contact your doctor or pharmacist. Nothing was changed.";
const CLINICAL = "I can't give medical advice. Please ask your doctor or pharmacist. Nothing was changed.";
const OUT_OF_SCOPE =
  "I can't do that by voice yet, and nothing was changed. To report or snooze a dose, use the buttons in Today's doses.";
const REPHRASE = `Sorry, I didn't understand that. Nothing was changed. You can ask: "${SUPPORTED[0]}", "${SUPPORTED[1]}" or "${SUPPORTED[2]}"`;
export const NOT_KEPT = "The transcript was not kept. Only the verified instructions and their quoted words were saved.";
export const NOT_CONFIRMED = "This is a reminder. The booking is not confirmed.";

// The English answer wording. Malayalam and Hindi are in answers.i18n.ts (#32).
const EN: Words = {
  stop: ".",
  date: fmtDateLong,
  state: STATE_WORDS,
  snoozedUntil: (t) => `snoozed until ${t}`,
  at: (t) => `at ${t}`,
  reminder: (m, t) => `${(fmtMeal(m) ?? "").toLowerCase()}, reminder ${t}`,
  noneToday: (name) => `No doses are scheduled today for ${name} in the verified care plan.`,
  todayHead: (n, name) => (n === 1 ? `One dose today for ${name}.` : `${n} doses today for ${name}.`),
  listOnScreen: "The list is on the screen.",
  noFollowUp: (name) => `No upcoming follow-up is recorded for ${name}.`,
  followUpHead: (name, date) => `Next follow-up for ${name}: ${date}.`,
  time: (t) => `Time ${t}`,
  noTime: "No time was given",
  place: (f) => `Place: ${f}`,
  noPlace: "No place was given",
  confirmed: "The record marks the booking as confirmed.",
  notConfirmed: NOT_CONFIRMED,
  sourceGone: "From a consultation that is no longer on this device.",
  sourceOn: (d) => `From the consultation on ${d}.`,
  sourceApplied: (d) => `From a consultation whose transcript was not kept (instructions applied on ${d}).`,
  doctorWords: (q) => `The doctor's words: ${q}`,
  noQuote: "No quote was saved.",
  keptLabel: (date, time) => `${date}, ${time}`,
  statedLabel: (date) => `${date} (transcript not kept)`,
  appliedLabel: (date) => `instructions applied on ${date} (transcript not kept)`,
  medicineTitle: (m) => `Medicine: ${m}`,
  followUpTitle: (date) => `Follow-up: ${date}`,
  measurementTitle: (metric) => `Measurement: ${metric}`,
  freq: fmtFreq,
  day: fmtDay,
  meal: (m) => fmtMeal(m)?.toLowerCase() ?? null,
  noUnit: "No unit or target given.",
  appliedHead: (date, name) => `A consultation with instructions applied on ${date}, for ${name}.`,
  keptHead: (label, name) => `The consultation on ${label}, for ${name}.`,
  notKept: NOT_KEPT,
  unreadable: "The transcript could not be read on this device.",
  verifiedCount: (n) => `Verified instructions: ${n}.`,
  noneVerified: "No verified instructions were saved from this consultation.",
  heardCount: (n) => `From the transcript, not verified: ${n} line${n === 1 ? "" : "s"} labeled as the doctor.`,
  noHeard: "No transcript lines are labeled as the doctor.",
  quoted: "Quoted:",
  heardLabel: "From the transcript, not verified:",
  detailsOnScreen: "The details are on the screen.",
  noConsultation: (name) => `No consultation is recorded for ${name}.`,
  chooseLead: (name, n) => `${name} has ${n} consultations.`,
  retryLead: "That did not match one consultation.",
  which: "Which one?",
  mostRecent: ", the most recent",
  tapHint: "Tap one, or say its number or date.",
  doseChange: DOSE_CHANGE,
  clinical: CLINICAL,
  outOfScope: OUT_OF_SCOPE,
  rephrase: REPHRASE,
  gone: "That consultation is no longer on this device. Nothing was changed.",
};

export const WORDS: Record<AnswerLocale, Words> = { "en-IN": EN, "ml-IN": ML, "hi-IN": HI };

const MAX_HEARD = 3;
const MAX_HEARD_CHARS = 200;

export async function loadRecords(
  profileId: string,
  plans: Pick<PlanRepository, "listActive" | "listFollowUps" | "listMeasurementTasks">,
  doses: Pick<DoseRepository, "reports" | "reminderPrefs" | "snoozes">,
  consultations: Pick<ConsultationRepository, "list" | "revisions"> | null,
): Promise<Records> {
  const [p, reports, prefs, snoozes, followUps, tasks, list] = await Promise.all([
    plans.listActive(profileId),
    doses.reports(profileId),
    doses.reminderPrefs(profileId),
    doses.snoozes(profileId),
    plans.listFollowUps(profileId),
    plans.listMeasurementTasks(profileId),
    consultations ? consultations.list(profileId) : Promise.resolve([]),
  ]);
  const drafts = await Promise.all(
    list.map(async (draft) => {
      const revs = await consultations!.revisions(profileId, draft.id).catch(() => []);
      return { draft, latest: revs.find((v) => v.revision === draft.latestRevision) ?? null };
    }),
  );
  return { profileId, plans: p, reports, prefs, snoozes, followUps, tasks, drafts };
}

const spoken = (caption: string, short: string) => (caption.length <= MAX_SPOKEN_CHARS ? caption : short);

// The medicine exactly as stored: name, strength and dose with their units.
const medicineOf = (p: MedicationPlan) => `${p.nameRaw}${p.strength ? ` ${fmtQty(p.strength)}` : ""}, ${fmtQty(p.dose)}`;

function doseLine(o: Occurrence, p: MedicationPlan, timeZone: string, w: Words): DoseLine {
  const medicine = medicineOf(p);
  const when = o.medicalTime ? w.at(o.medicalTime) : w.reminder(o.mealTiming, o.reminderTime);
  const state = o.state === "snoozed" && o.snoozedUntil ? w.snoozedUntil(localTimeIn(new Date(o.snoozedUntil), timeZone)) : w.state[o.state];
  return { id: o.id, medicine, when, state };
}

function today(r: Records, name: string, now: Date, timeZone: string, w: Words): Answer {
  const plans = r.plans.filter((p) => p.profileId === r.profileId && p.status === "active");
  const reports = r.reports.filter((x) => x.profileId === r.profileId);
  const byId = new Map(plans.map((p) => [p.id, p]));
  const lines = todaysOccurrences(plans, reports, r.prefs, now, timeZone, r.snoozes).map((o) => doseLine(o, byId.get(o.planId)!, timeZone, w));
  if (lines.length === 0) {
    const caption = w.noneToday(name);
    return { kind: "today", caption, spoken: caption, lines };
  }
  const head = w.todayHead(lines.length, name);
  const caption = `${head} ${lines.map((l) => `${l.medicine}, ${l.when}: ${l.state}${w.stop}`).join(" ")}`;
  return { kind: "today", caption, spoken: spoken(caption, `${head} ${w.listOnScreen}`), lines };
}

const uniq = (xs: string[]) => [...new Set(xs)];
const quotesOf = (x: { provenance: { quotes: { quote: string }[] } }) => uniq(x.provenance.quotes.map((q) => q.quote));
const quoted = (qs: string[]) => qs.map((q) => `"${q}"`).join(" ");

// Every consultation of this profile, most recent first. Retained drafts carry
// their own date; a consultation known only from applied instructions (the
// transcript was not kept) uses the stated consultation date of a relative
// follow-up if there is one, else the day its instructions were applied.
export function consultationsOf(r: Records, timeZone: string, locale: AnswerLocale = "en-IN"): Consult[] {
  const w = WORDS[locale];
  const out = new Map<string, Consult>();
  for (const { draft } of r.drafts) {
    if (draft.profileId !== r.profileId) continue;
    const date = localDateIn(draft.createdAt, timeZone);
    const time = localTimeIn(new Date(draft.createdAt), timeZone);
    out.set(draft.id, { id: draft.id, label: w.keptLabel(w.date(date), time), date, time, at: draft.createdAt, kept: true, applied: false });
  }
  const applied = [...r.plans, ...r.followUps, ...r.tasks].filter((x) => x.profileId === r.profileId && !out.has(x.consultationId));
  for (const x of [...applied].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (out.has(x.consultationId)) continue;
    const stated = r.followUps.find((f) => f.profileId === r.profileId && f.consultationId === x.consultationId && f.resolvedFrom)?.resolvedFrom?.consultationDate;
    const date = stated ?? localDateIn(x.createdAt, timeZone);
    const label = stated ? w.statedLabel(w.date(date)) : w.appliedLabel(w.date(date));
    out.set(x.consultationId, { id: x.consultationId, label, date, time: null, at: x.createdAt, kept: false, applied: !stated });
  }
  return [...out.values()].sort((a, b) => b.at.localeCompare(a.at));
}

const sourceOf = (r: Records, consultationId: string, timeZone: string, w: Words) => {
  const c = consultationsOf(r, timeZone).find((x) => x.id === consultationId);
  if (!c) return w.sourceGone;
  if (!c.applied) return w.sourceOn(w.date(c.date));
  return w.sourceApplied(w.date(c.date));
};

// "Time 10:30. Place: Ward 3 OPD." and the booking line for one follow-up.
const whenWhere = (f: FollowUp, w: Words) =>
  `${f.localTime ? w.time(f.localTime) : w.noTime}${w.stop} ${f.facility ? w.place(f.facility) : w.noPlace}${w.stop} ${f.status === "confirmed_booking" ? w.confirmed : w.notConfirmed}`;

function followUp(r: Records, name: string, now: Date, timeZone: string, w: Words): Answer {
  const date = localDateIn(now, timeZone);
  const next = r.followUps
    .filter((f) => f.profileId === r.profileId && (f.status === "reminder" || f.status === "confirmed_booking") && f.localDate >= date)
    .sort((a, b) => a.localDate.localeCompare(b.localDate) || a.createdAt.localeCompare(b.createdAt))[0];
  if (!next) {
    const caption = w.noFollowUp(name);
    return { kind: "follow_up", caption, spoken: caption, quotes: [] };
  }
  // No booking evidence is stored by this build: only "reminder" follow-ups are created.
  const quotes = quotesOf(next);
  const head = `${w.followUpHead(name, w.date(next.localDate))} ${whenWhere(next, w)}`;
  const source = `${sourceOf(r, next.consultationId, timeZone, w)} ${quotes.length ? w.doctorWords(quoted(quotes)) : w.noQuote}`;
  const caption = `${head} ${source}`;
  return { kind: "follow_up", caption, spoken: spoken(caption, head), quotes };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

// Dates named in the text as "28 Nov", "28 November 2026", "November 28th" or "2026-11-28".
function namedDates(t: string): { y: string | null; m: string; d: string }[] {
  const out: { y: string | null; m: string; d: string }[] = [];
  const two = (n: string) => n.padStart(2, "0");
  const month = (w: string) => String(MONTHS.indexOf(w.slice(0, 3)) + 1).padStart(2, "0");
  const mon = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  for (const x of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${mon}\\.?(?:,? (\\d{4}))?`, "g"))) out.push({ y: x[3] ?? null, m: month(x[2]), d: two(x[1]) });
  for (const x of t.matchAll(new RegExp(`\\b${mon}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?`, "g"))) out.push({ y: x[3] ?? null, m: month(x[1]), d: two(x[2]) });
  for (const x of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.push({ y: x[1], m: x[2], d: x[3] });
  return out;
}

// Picks exactly one consultation from what the user said, or null. With
// `ordinals` (answering Ayu's "which one?") a number or "first"/"second" picks
// that option. A named date or "latest"/"last"/"most recent" works either way.
export function pickConsultation(text: string, options: Consult[], ordinals: boolean): Consult | null {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (options.length === 0) return null;
  const dates = namedDates(t);
  if (dates.length > 0) {
    const hits = options.filter((o) => dates.some((d) => o.date.slice(5) === `${d.m}-${d.d}` && (d.y === null || o.date.startsWith(d.y))));
    return hits.length === 1 ? hits[0] : null;
  }
  if (/\b(latest|last|most recent|newest)\b/.test(t)) return options[0];
  if (!ordinals) return null;
  const num = t.match(/^(?:number |option |the )?(\d{1,2})(?:st|nd|rd|th)?(?: one)?[.!]?$/);
  const word = ORDINALS.findIndex((w) => new RegExp(`\\b${w}\\b`).test(t));
  const i = num ? Number(num[1]) - 1 : word;
  return i >= 0 && i < options.length ? options[i] : null;
}

function verifiedOf(r: Records, id: string, w: Words): VerifiedItem[] {
  const own = <T extends { profileId: string; consultationId: string }>(xs: T[]) => xs.filter((x) => x.profileId === r.profileId && x.consultationId === id);
  const meds = own(r.plans)
    .filter((p) => p.status === "active")
    .map((p) => {
      const when = [w.freq(p.frequency), w.day(p.weekday), w.meal(p.mealTiming), p.explicitTimes?.length ? w.at(p.explicitTimes.join(", ")) : null];
      return {
        id: p.id,
        title: w.medicineTitle(medicineOf(p)),
        detail: when.filter(Boolean).join(", "),
        quotes: quotesOf(p),
      };
    });
  const fus = own(r.followUps)
    .filter((f) => f.status === "reminder" || f.status === "confirmed_booking")
    .map((f) => ({
      id: f.id,
      title: w.followUpTitle(w.date(f.localDate)),
      detail: whenWhere(f, w),
      quotes: quotesOf(f),
    }));
  const tasks = own(r.tasks).map((m) => ({
    id: m.id,
    title: w.measurementTitle(m.metric),
    detail: `${[w.freq(m.frequency), m.timing].filter(Boolean).join(", ")}${w.stop} ${w.noUnit}`,
    quotes: quotesOf(m),
  }));
  return [...meds, ...fus, ...tasks];
}

// The answer for one selected consultation: verified instructions with their
// quotes, then the doctor-labeled transcript lines exactly as stored (never
// paraphrased). Long lines are left in the transcript rather than cut short.
export function consultationAnswer(r: Records, c: Consult, name: string, locale: AnswerLocale = "en-IN"): Answer {
  const w = WORDS[locale];
  const verified = verifiedOf(r, c.id, w);
  const draft = r.drafts.find((d) => d.draft.id === c.id && d.draft.profileId === r.profileId);
  const latest = c.kept && draft?.latest && draft.latest.profileId === r.profileId ? draft.latest : null;
  const doctor = latest ? latest.segments.filter((s) => s.speaker === "doctor").map((s) => s.text.trim()) : [];
  const heard = latest ? doctor.filter((x) => cpLen(x) <= MAX_HEARD_CHARS).slice(0, MAX_HEARD) : null;
  const more = heard ? doctor.length - heard.length : 0;
  const head = c.applied ? w.appliedHead(w.date(c.date), name) : w.keptHead(c.kept ? c.label : w.date(c.date), name);
  const parts = [head];
  if (!c.kept) parts.push(w.notKept);
  else if (!latest) parts.push(w.unreadable);
  parts.push(verified.length ? w.verifiedCount(verified.length) : w.noneVerified);
  if (heard) parts.push(doctor.length ? w.heardCount(doctor.length) : w.noHeard);
  const caption = parts.join(" ");
  const long = [
    caption,
    ...verified.map((v) => `${v.title}${w.stop} ${v.detail}${v.detail.endsWith(w.stop) ? "" : w.stop}${v.quotes.length ? ` ${w.quoted} ${quoted(v.quotes)}` : ""}`),
    ...(heard?.length ? [w.heardLabel, ...heard.map((h) => `"${h}"`)] : []),
  ].join(" ");
  return { kind: "consultation", caption, spoken: spoken(long, `${caption} ${w.detailsOnScreen}`), consultationId: c.id, verified, heard, more };
}

function consultation(r: Records, name: string, timeZone: string, question: string, locale: AnswerLocale): Answer {
  const list = consultationsOf(r, timeZone, locale);
  if (list.length === 0) {
    const caption = WORDS[locale].noConsultation(name);
    return { kind: "consultation", caption, spoken: caption, consultationId: "", verified: [], heard: null, more: 0 };
  }
  const c = list.length === 1 ? list[0] : pickConsultation(question, list, false);
  if (c) return consultationAnswer(r, c, name, locale);
  return chooseConsultation(list, name, false, locale);
}

// Ayu's "which one?" belongs to the session and profile that asked it. A reply
// from any other session (after a profile switch or cancel) resolves nothing.
export type PendingChoice = { sessionId: string; profileId: string; options: Consult[] };

export function resolveChoice(p: PendingChoice | null, now: { id: string; profileId: string | null }, text: string): Consult | null {
  if (!p || p.sessionId !== now.id || p.profileId !== now.profileId) return null;
  return pickConsultation(text, p.options, true);
}

export function chooseConsultation(options: Consult[], name: string, retry = false, locale: AnswerLocale = "en-IN"): Answer {
  const w = WORDS[locale];
  const lead = retry ? w.retryLead : w.chooseLead(name, options.length);
  const caption = `${lead} ${w.which} ${options.map((o, i) => `${i + 1}: ${o.label}${i === 0 ? w.mostRecent : ""}${w.stop}`).join(" ")} ${w.tapHint}`;
  return { kind: "choose", caption, spoken: spoken(caption, `${lead} ${w.which} ${w.listOnScreen}`), options };
}

// `locale` is the language of the question request (the profile language); English by default.
export function answer(result: IntentResult, r: Records, name: string, now: Date, timeZone: string, question = "", locale: AnswerLocale = "en-IN"): Answer {
  const w = WORDS[locale];
  switch (result.intent) {
    case "URGENT_HELP":
      return { kind: "urgent" };
    case "QUERY_TODAY":
      return today(r, name, now, timeZone, w);
    case "QUERY_NEXT_APPOINTMENT":
      return followUp(r, name, now, timeZone, w);
    case "QUERY_CONSULTATION":
      return consultation(r, name, timeZone, question, locale);
    case "UNSUPPORTED":
      if (result.slots.reason === "dose_change") return { kind: "refusal", caption: w.doseChange, spoken: w.doseChange };
      if (result.slots.reason === "clinical_advice") return { kind: "refusal", caption: w.clinical, spoken: w.clinical };
      if (result.slots.reason === "out_of_scope") return { kind: "refusal", caption: w.outOfScope, spoken: w.outOfScope };
      return { kind: "clarify", caption: w.rephrase, spoken: w.rephrase };
    default:
      // Any other proposal (a dose report, a snooze, a switch) is not handled by voice in this build.
      return { kind: "refusal", caption: w.outOfScope, spoken: w.outOfScope };
  }
}
