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
import { localDateIn } from "@/lib/plan/dates";
import { fmtQty } from "@/lib/plan/format";
import type { MessageKey } from "@/lib/i18n/messages";
import { createT } from "@/lib/i18n/t";
import { type ReadbackLocale, readbackTemplate } from "@/lib/plan/readback";
import { normalize } from "@/lib/plan/urgent";
import { type DoseReport, type DoseSnooze, type DoseState, localTimeIn, type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";

export const MAX_SPOKEN_CHARS = 500;

// Long dates follow the profile language. The calendar day comes from the profile time zone, so only the wording changes.
const dateIn = (d: string, locale: ReadbackLocale) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

// Ask Ayu's own error and notice lines, in the profile language.
export function askCopy(locale: ReadbackLocale) {
  const t = createT(locale);
  return {
    gone: t("ayu.answer.askGone"),
    failed: t("ayu.answer.askFailed"),
    tooLong: (max: number) => t("ayu.answer.askTooLong", { max }),
    readFailed: t("ayu.answer.askReadFailed"),
    whichDay: t("ayu.answer.whichDay"),
    yesterdayOrTomorrow: t("ayu.answer.yesterdayOrTomorrow"),
  };
}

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

const STATE_KEY: Record<DoseState, MessageKey> = {
  upcoming: "ayu.answer.state.upcoming",
  due: "ayu.answer.state.due",
  snoozed: "ayu.answer.state.snoozed",
  not_reported: "ayu.answer.state.not_reported",
  taken: "ayu.answer.state.taken",
  skipped: "ayu.answer.state.skipped",
};

export const NOT_KEPT = createT("en-IN")("ayu.answer.notKept");
export const NOT_CONFIRMED = createT("en-IN")("ayu.answer.notConfirmed");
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

function doseLine(o: Occurrence, p: MedicationPlan, timeZone: string, locale: ReadbackLocale): DoseLine {
  const t = createT(locale);
  const medicine = `${p.nameRaw}${p.strength ? ` ${fmtQty(p.strength)}` : ""}, ${fmtQty(p.dose)}`;
  const meal = o.mealTiming ? readbackTemplate(locale).meal(o.mealTiming).toLowerCase() : "";
  const when = o.medicalTime ? t("ayu.answer.at", { time: o.medicalTime }) : `${meal}, ${t("ayu.answer.reminder", { time: o.reminderTime })}`;
  const state = o.state === "snoozed" && o.snoozedUntil ? t("ayu.answer.snoozedUntil", { time: localTimeIn(new Date(o.snoozedUntil), timeZone) }) : t(STATE_KEY[o.state]);
  return { id: o.id, medicine, when, state };
}

// An instant whose profile-local calendar date is `localDate`. Only the date is used for a day other than
// today, so noon UTC is shifted by a day when the profile zone is far enough east or west to move it.
const DAY_MS = 86_400_000;
function anchorOf(localDate: string, timeZone: string): Date {
  const noon = Date.parse(`${localDate}T12:00:00Z`);
  const got = localDateIn(new Date(noon), timeZone);
  return new Date(got < localDate ? noon + DAY_MS : got > localDate ? noon - DAY_MS : noon);
}

// The doses of one profile-local day. Today uses the real clock and snoozes; any other day is
// "upcoming" when it is still ahead, otherwise reported or "not reported". Never "missed".
export function dayAnswer(r: Records, name: string, localDate: string, now: Date, timeZone: string, locale: ReadbackLocale): Answer {
  const t = createT(locale);
  const today = localDateIn(now, timeZone);
  const isToday = localDate === today;
  const plans = r.plans.filter((p) => p.profileId === r.profileId && p.status === "active");
  const reports = r.reports.filter((x) => x.profileId === r.profileId);
  const byId = new Map(plans.map((p) => [p.id, p]));
  const at = isToday ? now : anchorOf(localDate, timeZone);
  const dated = (o: Occurrence): Occurrence => {
    if (isToday || o.state === "taken" || o.state === "skipped") return o;
    return { ...o, state: localDate > today ? "upcoming" : "not_reported" };
  };
  const lines = todaysOccurrences(plans, reports, r.prefs, at, timeZone, isToday ? r.snoozes : [])
    .map(dated)
    .map((o) => doseLine(o, byId.get(o.planId)!, timeZone, locale));
  const when = dateIn(localDate, locale);
  if (lines.length === 0) {
    const caption = isToday ? t("ayu.answer.todayNone", { name }) : t("ayu.answer.dayNone", { date: when, name });
    return { kind: "today", caption, spoken: caption, lines };
  }
  const head = isToday
    ? lines.length === 1 ? t("ayu.answer.todayOne", { name }) : t("ayu.answer.todayMany", { count: lines.length, name })
    : lines.length === 1 ? t("ayu.answer.dayOne", { date: when, name }) : t("ayu.answer.dayMany", { count: lines.length, date: when, name });
  const caption = `${head} ${lines.map((l) => `${l.medicine}, ${l.when}: ${l.state}.`).join(" ")}`;
  return { kind: "today", caption, spoken: spoken(caption, `${head} ${t("ayu.answer.todayHint")}`), lines };
}

// Hindi "kal" means both yesterday and tomorrow, so it needs a choice. Only the bare word counts.
const KAL = /^(?:(?:what about|and) )?(kal|कल)$/;
export const isKal = (text: string): boolean => KAL.test(normalize(text).replace(/[?!.]/g, "").replace(/\s+/g, " ").trim());

const uniq = (xs: string[]) => [...new Set(xs)];
const quotesOf = (x: { provenance: { quotes: { quote: string }[] } }) => uniq(x.provenance.quotes.map((q) => q.quote));
const quoted = (qs: string[]) => qs.map((q) => `"${q}"`).join(" ");

// Every consultation of this profile, most recent first. Retained drafts carry
// their own date; a consultation known only from applied instructions (the
// transcript was not kept) uses the stated consultation date of a relative
// follow-up if there is one, else the day its instructions were applied.
export function consultationsOf(r: Records, timeZone: string, locale: ReadbackLocale): Consult[] {
  const t = createT(locale);
  const out = new Map<string, Consult>();
  for (const { draft } of r.drafts) {
    if (draft.profileId !== r.profileId) continue;
    const date = localDateIn(draft.createdAt, timeZone);
    const time = localTimeIn(new Date(draft.createdAt), timeZone);
    out.set(draft.id, { id: draft.id, label: `${dateIn(date, locale)}, ${time}`, date, time, at: draft.createdAt, kept: true, applied: false });
  }
  const applied = [...r.plans, ...r.followUps, ...r.tasks].filter((x) => x.profileId === r.profileId && !out.has(x.consultationId));
  for (const x of [...applied].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (out.has(x.consultationId)) continue;
    const stated = r.followUps.find((f) => f.profileId === r.profileId && f.consultationId === x.consultationId && f.resolvedFrom)?.resolvedFrom?.consultationDate;
    const date = stated ?? localDateIn(x.createdAt, timeZone);
    const label = stated ? t("ayu.answer.storedLabel", { date: dateIn(date, locale) }) : t("ayu.answer.appliedLabel", { date: dateIn(date, locale) });
    out.set(x.consultationId, { id: x.consultationId, label, date, time: null, at: x.createdAt, kept: false, applied: !stated });
  }
  return [...out.values()].sort((a, b) => b.at.localeCompare(a.at));
}

const sourceOf = (r: Records, consultationId: string, timeZone: string, locale: ReadbackLocale) => {
  const t = createT(locale);
  const c = consultationsOf(r, timeZone, locale).find((x) => x.id === consultationId);
  if (!c) return t("ayu.answer.gone");
  if (!c.applied) return t("ayu.answer.fromOn", { date: dateIn(c.date, locale) });
  return t("ayu.answer.appliedSrc", { date: dateIn(c.date, locale) });
};

function followUp(r: Records, name: string, now: Date, timeZone: string, locale: ReadbackLocale): Answer {
  const t = createT(locale);
  const date = localDateIn(now, timeZone);
  const next = r.followUps
    .filter((f) => f.profileId === r.profileId && (f.status === "reminder" || f.status === "confirmed_booking") && f.localDate >= date)
    .sort((a, b) => a.localDate.localeCompare(b.localDate) || a.createdAt.localeCompare(b.createdAt))[0];
  if (!next) {
    const caption = t("ayu.answer.followNone", { name });
    return { kind: "follow_up", caption, spoken: caption, quotes: [] };
  }
  const time = next.localTime ? t("ayu.answer.time", { time: next.localTime }) : t("ayu.answer.noTime");
  const where = next.facility ? t("ayu.answer.place", { place: next.facility }) : t("ayu.answer.noPlace");
  // No booking evidence is stored by this build: only "reminder" follow-ups are created.
  const booking = next.status === "confirmed_booking" ? t("ayu.answer.confirmedBooking") : t("ayu.answer.notConfirmed");
  const quotes = quotesOf(next);
  const head = `${t("ayu.answer.next", { name, date: dateIn(next.localDate, locale) })} ${time} ${where} ${booking}`;
  const source = `${sourceOf(r, next.consultationId, timeZone, locale)} ${quotes.length ? t("ayu.answer.doctorWords", { quotes: quoted(quotes) }) : t("ayu.answer.noQuote")}`;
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

function verifiedOf(r: Records, id: string, locale: ReadbackLocale): VerifiedItem[] {
  const t = createT(locale);
  const tm = readbackTemplate(locale);
  const own = <T extends { profileId: string; consultationId: string }>(xs: T[]) => xs.filter((x) => x.profileId === r.profileId && x.consultationId === id);
  const meds = own(r.plans)
    .filter((p) => p.status === "active")
    .map((p) => {
      const when = [p.frequency ? tm.freq[p.frequency] : null, p.weekday ? tm.day[p.weekday] : null, p.mealTiming ? tm.meal(p.mealTiming).toLowerCase() : null, p.explicitTimes?.length ? `at ${p.explicitTimes.join(", ")}` : null];
      return {
        id: p.id,
        title: `${t("ayu.answer.medicine")} ${p.nameRaw}${p.strength ? ` ${fmtQty(p.strength)}` : ""}, ${fmtQty(p.dose)}`,
        detail: when.filter(Boolean).join(", "),
        quotes: quotesOf(p),
      };
    });
  const fus = own(r.followUps)
    .filter((f) => f.status === "reminder" || f.status === "confirmed_booking")
    .map((f) => ({
      id: f.id,
      title: `${t("ayu.answer.followUp")} ${dateIn(f.localDate, locale)}`,
      detail: `${f.localTime ? t("ayu.answer.time", { time: f.localTime }) : t("ayu.answer.noTime")} ${f.facility ? t("ayu.answer.place", { place: f.facility }) : t("ayu.answer.noPlace")} ${f.status === "confirmed_booking" ? t("ayu.answer.confirmedBooking") : t("ayu.answer.notConfirmed")}`,
      quotes: quotesOf(f),
    }));
  const tasks = own(r.tasks).map((m) => ({
    id: m.id,
    title: `${t("ayu.answer.measurement")} ${m.metric}`,
    detail: `${[m.frequency ? tm.freq[m.frequency] : null, m.timing].filter(Boolean).join(", ")}. ${t("ayu.answer.noUnit")}`,
    quotes: quotesOf(m),
  }));
  return [...meds, ...fus, ...tasks];
}

// The answer for one selected consultation: verified instructions with their
// quotes, then the doctor-labeled transcript lines exactly as stored (never
// paraphrased). Long lines are left in the transcript rather than cut short.
export function consultationAnswer(r: Records, c: Consult, name: string, locale: ReadbackLocale): Answer {
  const t = createT(locale);
  const verified = verifiedOf(r, c.id, locale);
  const draft = r.drafts.find((d) => d.draft.id === c.id && d.draft.profileId === r.profileId);
  const latest = c.kept && draft?.latest && draft.latest.profileId === r.profileId ? draft.latest : null;
  const doctor = latest ? latest.segments.filter((s) => s.speaker === "doctor").map((s) => s.text.trim()) : [];
  const heard = latest ? doctor.filter((x) => cpLen(x) <= MAX_HEARD_CHARS).slice(0, MAX_HEARD) : null;
  const more = heard ? doctor.length - heard.length : 0;
  const head = c.applied ? t("ayu.answer.cApplied", { date: dateIn(c.date, locale), name }) : t("ayu.answer.cOn", { label: c.kept ? c.label : dateIn(c.date, locale), name });
  const parts = [head];
  if (!c.kept) parts.push(t("ayu.answer.notKept"));
  else if (!latest) parts.push(t("ayu.answer.unreadable"));
  parts.push(verified.length ? t("ayu.answer.verifiedN", { count: verified.length }) : t("ayu.answer.noVerified"));
  if (heard) parts.push(doctor.length ? t("ayu.answer.heard", { count: doctor.length }) : t("ayu.answer.noDoctor"));
  const caption = parts.join(" ");
  const long = [
    caption,
    ...verified.map((v) => `${v.title}. ${v.detail}${v.detail.endsWith(".") ? "" : "."}${v.quotes.length ? ` ${t("ayu.answer.quoted")} ${quoted(v.quotes)}` : ""}`),
    ...(heard?.length ? [t("ayu.answer.heardHead"), ...heard.map((h) => `"${h}"`)] : []),
  ].join(" ");
  return { kind: "consultation", caption, spoken: spoken(long, `${caption} ${t("ayu.answer.details")}`), consultationId: c.id, verified, heard, more };
}

function consultation(r: Records, name: string, timeZone: string, locale: ReadbackLocale, question: string): Answer {
  const t = createT(locale);
  const list = consultationsOf(r, timeZone, locale);
  if (list.length === 0) {
    const caption = t("ayu.answer.cNone", { name });
    return { kind: "consultation", caption, spoken: caption, consultationId: "", verified: [], heard: null, more: 0 };
  }
  const c = list.length === 1 ? list[0] : pickConsultation(question, list, false);
  if (c) return consultationAnswer(r, c, name, locale);
  return chooseConsultation(list, name, locale);
}

// Ayu's "which one?" belongs to the session and profile that asked it. A reply
// from any other session (after a profile switch or cancel) resolves nothing.
export type PendingChoice = { sessionId: string; profileId: string; options: Consult[] };

export function resolveChoice(p: PendingChoice | null, now: { id: string; profileId: string | null }, text: string): Consult | null {
  if (!p || p.sessionId !== now.id || p.profileId !== now.profileId) return null;
  return pickConsultation(text, p.options, true);
}

export function chooseConsultation(options: Consult[], name: string, locale: ReadbackLocale, retry = false): Answer {
  const t = createT(locale);
  const lead = retry ? t("ayu.answer.retry") : t("ayu.answer.chooseLead", { name, count: options.length });
  const list = options.map((o, i) => `${i + 1}: ${o.label}${i === 0 ? `, ${t("ayu.answer.mostRecent")}` : ""}.`).join(" ");
  const caption = `${lead} ${t("ayu.answer.which")} ${list} ${t("ayu.answer.tap")}`;
  return { kind: "choose", caption, spoken: spoken(caption, `${lead} ${t("ayu.answer.which")} ${t("ayu.answer.details")}`), options };
}

export function answer(result: IntentResult, r: Records, name: string, now: Date, timeZone: string, locale: ReadbackLocale, question = ""): Answer {
  const t = createT(locale);
  switch (result.intent) {
    case "URGENT_HELP":
      return { kind: "urgent" };
    case "QUERY_TODAY":
      return dayAnswer(r, name, localDateIn(now, timeZone), now, timeZone, locale);
    case "QUERY_NEXT_APPOINTMENT":
      return followUp(r, name, now, timeZone, locale);
    case "QUERY_CONSULTATION":
      return consultation(r, name, timeZone, locale, question);
    case "UNSUPPORTED":
      if (result.slots.reason === "dose_change") return { kind: "refusal", caption: t("ayu.answer.doseChange"), spoken: t("ayu.answer.doseChange") };
      if (result.slots.reason === "clinical_advice") return { kind: "refusal", caption: t("ayu.answer.clinical"), spoken: t("ayu.answer.clinical") };
      if (result.slots.reason === "out_of_scope") return { kind: "refusal", caption: t("ayu.answer.outOfScope"), spoken: t("ayu.answer.outOfScope") };
      const rephrase = t("ayu.answer.rephrase", { first: SUPPORTED[0], second: SUPPORTED[1], third: SUPPORTED[2] });
      return { kind: "clarify", caption: rephrase, spoken: rephrase };
    default:
      // Any other proposal (a dose report, a snooze, a switch) is not handled by voice in this build.
      return { kind: "refusal", caption: t("ayu.answer.outOfScope"), spoken: t("ayu.answer.outOfScope") };
  }
}
