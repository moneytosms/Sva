import { CandidateRecord } from "@sva/contracts";
import type { ConsultationDraft } from "@/lib/consultation/model";
import { StoredReport } from "@/lib/db/doses";
import type { ProfileExport } from "@/lib/db/export";
import type { Observation } from "@/lib/db/observations";
import type { FollowUp, MeasurementTask, MedicationPlan } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import type { StoredSymptom } from "@/lib/db/symptoms";
import type { MessageKey } from "@/lib/i18n/messages";
import { createT, type TFunction } from "@/lib/i18n/t";
import { addDays, fmtDate, fmtDateLong, isLocalDate, localDateIn } from "./dates";
import { fmtDay, fmtFreq, fmtMeal, fmtQty } from "./format";
import { localTimeIn, occurrenceId, slotsFor } from "./occurrences";

// Pre-visit summary (#31, SPEC 4.5). A pure, deterministic copy of saved records:
// no advice, no interpretation, no scores. Verified instructions and patient
// reports are kept in separate sections so one is never mistaken for the other.

export const NONE = createT("en-IN")("summary.none");
export const DEFAULT_DAYS = 30;

export type SummaryRows = {
  profile: Profile;
  consultations: ConsultationDraft[];
  candidates: CandidateRecord[];
  medicationPlans: MedicationPlan[];
  followUps: FollowUp[];
  measurementTasks: MeasurementTask[];
  doseReports: StoredReport[];
  observations: Observation[];
  symptoms: StoredSymptom[];
};

export type SummaryItem = { text: string; details: string[] };
export type SummaryGroup = { heading: string; note: string | null; items: SummaryItem[] };
export type SummarySection = { heading: string; intro: string; groups: SummaryGroup[] };
export type Summary = {
  profileName: string;
  timeZone: string;
  from: string;
  to: string;
  generatedAt: string;
  rangeLabel: string;
  generatedLabel: string;
  sections: SummarySection[];
};

export type SummaryOptions = { from: string; to: string; timeZone: string; generatedAt: Date };

// The export already holds one profile's rows from one readonly transaction, each
// schema-checked and owned by that profile. Candidates and dose reports are stored
// loosely there, so they are validated here with their own schemas.
export function summaryRows(e: ProfileExport): SummaryRows {
  const own = <T extends { profileId: string }>(rows: T[]) => rows.filter((r) => r.profileId === e.profile.id);
  const parse = <T>(rows: unknown[], s: { safeParse: (v: unknown) => { success: boolean; data?: T } }) =>
    rows.flatMap((r) => {
      const p = s.safeParse(r);
      return p.success ? [p.data as T] : [];
    });
  const r = e.records;
  return {
    profile: e.profile,
    consultations: own(r.consultations as ConsultationDraft[]),
    candidates: own(parse<CandidateRecord>(r.candidates, CandidateRecord)),
    medicationPlans: own(r.medicationPlans as MedicationPlan[]),
    followUps: own(r.followUps as FollowUp[]),
    measurementTasks: own(r.measurementTasks as MeasurementTask[]),
    doseReports: own(parse<StoredReport>(r.doseReports, StoredReport)),
    observations: own(r.observations as Observation[]),
    symptoms: own(r.symptoms as StoredSymptom[]),
  };
}

// Last 30 days ending today, inclusive, in the profile time zone.
export function defaultRange(now: Date, timeZone: string): { from: string; to: string } {
  const to = localDateIn(now, timeZone);
  return { from: addDays(to, -(DEFAULT_DAYS - 1)), to };
}

export function rangeProblem(from: string, to: string, today: string, t: TFunction = createT("en-IN")): string | null {
  if (!isLocalDate(from) || !isLocalDate(to)) return t("summary.range.needDates");
  if (from > to) return t("summary.range.order");
  if (to > today) return t("summary.range.future");
  return null;
}

const at = (iso: string, tz: string) => `${fmtDate(localDateIn(iso, tz))} ${localTimeIn(new Date(iso), tz)}`;
const METHOD = { prescription_checked: "summary.method.prescription", clinician_confirmed: "summary.method.clinician" } as const;
const verified = (v: MedicationPlan["verification"], tz: string, t: TFunction) =>
  t("summary.verified", { method: t(METHOD[v.method]), date: fmtDate(localDateIn(v.verifiedAt, tz)) });
const NOTE_KIND = {
  lifestyle: "summary.noteKind.lifestyle",
  patient_statement: "summary.noteKind.patient",
  uncertain: "summary.noteKind.uncertain",
} as const;
const STATE = { draft: "summary.state.draft", needs_review: "summary.state.needsReview", verified: "summary.state.verified" } as const;
const UNIT = { days: "summary.unit.days", weeks: "summary.unit.weeks" } as const;
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

const weekdayOf = (d: string) => WEEKDAYS[new Date(`${d}T00:00:00Z`).getUTCDay()];
const medName = (p: MedicationPlan) => [p.nameRaw, fmtQty(p.strength)].filter(Boolean).join(" ");

function consultationLine(id: string, dates: Map<string, string>, t: TFunction): string {
  const d = dates.get(id);
  return d ? t("summary.consultation", { date: fmtDate(d) }) : t("summary.consultation.unknown");
}

function medicine(p: MedicationPlan, tz: string, dates: Map<string, string>, t: TFunction): SummaryItem {
  const timing = p.explicitTimes?.length ? t("summary.at", { times: p.explicitTimes.join(", ") }) : fmtMeal(p.mealTiming, t);
  const freq =
    p.frequency === "weekly"
      ? t("summary.weekly", { frequency: fmtFreq(p.frequency, t) ?? "", day: fmtDay(p.weekday, t) ?? "" })
      : fmtFreq(p.frequency, t);
  const changed =
    p.status === "superseded" && p.supersededAt
      ? ` ${t("summary.changedOn", { date: fmtDate(localDateIn(p.supersededAt, tz)) })}`
      : "";
  return {
    text: `${medName(p)}${changed}`,
    details: [
      ...(p.candidateVersion > 1 || changed ? [t("summary.version", { n: p.candidateVersion })] : []),
      t("summary.dose", { value: fmtQty(p.dose) ?? "" }),
      t("summary.frequency", { value: freq ?? "" }),
      t("summary.timing", { value: timing ?? t("summary.notSpecified") }),
      ...(p.startDate ? [t("summary.starts", { date: fmtDate(p.startDate) })] : []),
      verified(p.verification, tz, t),
      consultationLine(p.consultationId, dates, t),
    ],
  };
}

function followUp(f: FollowUp, tz: string, dates: Map<string, string>, t: TFunction): SummaryItem {
  const status: MessageKey =
    f.status === "reminder"
      ? "summary.followUp.reminder"
      : f.status === "confirmed_booking"
        ? "summary.followUp.confirmed"
        : "summary.followUp.completed";
  const from = f.resolvedFrom;
  return {
    text: fmtDateLong(f.localDate),
    details: [
      t("summary.time", { value: f.localTime ?? t("summary.notSpecified") }),
      t("summary.facility", { value: f.facility ?? t("summary.notSpecified") }),
      t("summary.status", { value: t(status) }),
      ...(from
        ? [t("summary.counted", { date: fmtDate(from.consultationDate), amount: from.amount, unit: t(UNIT[from.unit]) })]
        : []),
      verified(f.verification, tz, t),
      from && !dates.has(f.consultationId)
        ? t("summary.consultation", { date: fmtDate(from.consultationDate) })
        : consultationLine(f.consultationId, dates, t),
    ],
  };
}

function task(m: MeasurementTask, tz: string, dates: Map<string, string>, t: TFunction): SummaryItem {
  return {
    text: m.metric,
    details: [
      t("summary.frequency", { value: fmtFreq(m.frequency, t) ?? "" }),
      t("summary.timing", { value: m.timing ?? t("summary.notSpecified") }),
      t("summary.task.noTarget"),
      verified(m.verification, tz, t),
      consultationLine(m.consultationId, dates, t),
    ],
  };
}

// Dose occurrences a plan version had inside the range. A superseded version ends
// the day before it was changed (the new version owns that day). Today is left out
// so a dose that is not due yet is never counted as not reported.
function expected(p: MedicationPlan, from: string, to: string, today: string, tz: string): string[] {
  const start = [from, p.startDate ?? localDateIn(p.createdAt, tz)].sort()[1];
  let end = to < today ? to : addDays(today, -1);
  if (p.status === "superseded" && p.supersededAt) {
    const last = addDays(localDateIn(p.supersededAt, tz), -1);
    if (last < end) end = last;
  }
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (p.frequency === "weekly" && p.weekday !== weekdayOf(d)) continue;
    for (const { slot } of slotsFor(p)) out.push(occurrenceId(p.id, d, slot));
  }
  return out;
}

function doses(rows: SummaryRows, from: string, to: string, today: string, tz: string, t: TFunction): SummaryItem[] {
  // A correction copies today's report to the new version (carriedFrom); count it once.
  const ids = new Set(rows.doseReports.map((r) => r.id));
  const reports = rows.doseReports.filter((r) => r.date >= from && r.date <= to && !(r.carriedFrom && ids.has(r.carriedFrom)));
  const plans = [...rows.medicationPlans].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const known = new Set(plans.map((p) => p.id));
  const items = plans.flatMap((p) => {
    const mine = reports.filter((r) => r.planId === p.id);
    const open = expected(p, from, to, today, tz).filter((id) => !ids.has(id)).length;
    const taken = mine.filter((r) => r.status === "taken").length;
    const skipped = mine.length - taken;
    if (!mine.length && !open) return [];
    const ver = p.candidateVersion > 1 || p.status === "superseded" ? ` ${t("summary.versionTag", { n: p.candidateVersion })}` : "";
    return [
      {
        text: `${medName(p)}${ver}`,
        details: [t("summary.taken", { n: taken }), t("summary.skipped", { n: skipped }), t("summary.notReported", { n: open })],
      },
    ];
  });
  const orphan = reports.filter((r) => !known.has(r.planId));
  if (orphan.length) {
    const taken = orphan.filter((r) => r.status === "taken").length;
    items.push({
      text: t("summary.orphan"),
      details: [t("summary.taken", { n: taken }), t("summary.skipped", { n: orphan.length - taken })],
    });
  }
  return items;
}

function pending(c: CandidateRecord, t: TFunction): SummaryItem | null {
  const p = c.proposal;
  if (p.kind === "note") return null;
  const [label, value]: [MessageKey, string | null] =
    p.kind === "medication"
      ? ["summary.kind.medicine", p.name.value]
      : p.kind === "follow_up"
        ? ["summary.kind.followUp", p.date.value ? fmtDate(p.date.value) : null]
        : ["summary.kind.measurement", p.metric.value];
  return {
    text: t("summary.pending", { label: t(label), value: value ?? t("summary.notSpecified") }),
    details: [t("summary.status", { value: t(STATE[c.state as keyof typeof STATE]) })],
  };
}

export function buildSummary(
  rows: SummaryRows,
  { from, to, timeZone: tz, generatedAt }: SummaryOptions,
  t: TFunction = createT("en-IN"),
): Summary {
  const today = localDateIn(generatedAt, tz);
  const dates = new Map(rows.consultations.map((c) => [c.id, localDateIn(c.createdAt, tz)]));
  const inRange = (d: string) => d >= from && d <= to;
  const byTime = <T extends { createdAt: string; id: string }>(a: T, b: T) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

  const active = rows.medicationPlans.filter((p) => p.status === "active").sort(byTime);
  const changed = rows.medicationPlans
    .filter((p) => p.status === "superseded" && p.supersededAt && inRange(localDateIn(p.supersededAt, tz)))
    .sort(byTime);
  const follow = rows.followUps
    .filter((f) => f.status !== "cancelled" && f.localDate >= from)
    .sort((a, b) => a.localDate.localeCompare(b.localDate) || byTime(a, b));
  const tasks = rows.measurementTasks.filter((m) => m.status === "active").sort(byTime);

  const symptoms = rows.symptoms
    .filter((s) => inRange(localDateIn(s.recordedAt, tz)))
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt) || a.id.localeCompare(b.id));
  const obs = rows.observations
    .filter((o) => inRange(o.measuredLocalDate))
    .sort((a, b) => a.measuredAt.localeCompare(b.measuredAt) || a.id.localeCompare(b.id));

  const open = rows.candidates
    .filter((c) => c.state !== "applied" && c.state !== "rejected")
    .sort((a, b) => a.consultationId.localeCompare(b.consultationId) || a.proposal.id.localeCompare(b.proposal.id));
  const notes = open.flatMap((c) =>
    c.proposal.kind === "note"
      ? [{ text: c.proposal.text, details: [t(NOTE_KIND[c.proposal.noteKind]), consultationLine(c.consultationId, dates, t)] }]
      : [],
  );
  const items = open.flatMap((c) => {
    const i = pending(c, t);
    return i ? [{ ...i, details: [...i.details, consultationLine(c.consultationId, dates, t)] }] : [];
  });

  return {
    profileName: rows.profile.displayName,
    timeZone: tz,
    from,
    to,
    generatedAt: generatedAt.toISOString(),
    rangeLabel: t("summary.range", { from: fmtDate(from), to: fmtDate(to), tz }),
    generatedLabel: t("summary.generated", { at: at(generatedAt.toISOString(), tz), tz }),
    sections: [
      {
        heading: t("summary.section.verified"),
        intro: t("summary.section.verifiedIntro"),
        groups: [
          {
            heading: t("summary.group.medicines"),
            note: null,
            items: [...active, ...changed].map((p) => medicine(p, tz, dates, t)),
          },
          { heading: t("summary.group.followUps"), note: null, items: follow.map((f) => followUp(f, tz, dates, t)) },
          { heading: t("summary.group.tasks"), note: null, items: tasks.map((m) => task(m, tz, dates, t)) },
        ],
      },
      {
        heading: t("summary.section.patient"),
        intro: t("summary.section.patientIntro"),
        groups: [
          {
            heading: t("summary.group.doses"),
            note: t("summary.doses.note"),
            items: doses(rows, from, to, today, tz, t),
          },
          {
            heading: t("summary.group.symptoms"),
            note: null,
            items: symptoms.map((s) => ({
              text: s.description,
              details: [
                s.onset.localDate
                  ? t("summary.onsetDate", { raw: s.onset.raw, date: fmtDate(s.onset.localDate) })
                  : t("summary.onset", { raw: s.onset.raw }),
                t("summary.recorded", { at: at(s.recordedAt, tz) }),
              ],
            })),
          },
          {
            heading: t("summary.group.measurements"),
            note: null,
            items: obs.map((o) => ({
              text: t("summary.observation", { metric: o.metric, value: o.valueRaw, unit: o.unit }),
              details: [
                t("summary.measured", { at: at(o.measuredAt, tz) }),
                ...(o.context ? [t("summary.context", { context: o.context })] : []),
              ],
            })),
          },
        ],
      },
      {
        heading: t("summary.section.review"),
        intro: t("summary.section.reviewIntro"),
        groups: [
          { heading: t("summary.group.notes"), note: null, items: notes },
          { heading: t("summary.group.instructions"), note: null, items },
        ],
      },
    ],
  };
}

// Plain text keeps the file self-contained and readable anywhere, and user text
// (symptoms, notes) can never become markup.
export function summaryText(s: Summary, t: TFunction = createT("en-IN")): string {
  const out = [
    t("summary.title"),
    "",
    t("summary.profile", { name: s.profileName }),
    t("summary.period", { range: s.rangeLabel }),
    s.generatedLabel,
  ];
  for (const sec of s.sections) {
    out.push("", sec.heading.toUpperCase(), sec.intro);
    for (const g of sec.groups) {
      out.push("", `${g.heading}:`);
      if (g.note) out.push(g.note);
      if (!g.items.length) out.push(`  ${t("summary.none")}`);
      for (const i of g.items) out.push(`- ${i.text}`, ...i.details.map((d) => `    ${d}`));
    }
  }
  return `${out.join("\n")}\n`;
}

// "sva-summary-Meera-2026-11-01-to-2026-11-30.txt". Characters unsafe in file names become "-".
export const summaryFileName = (s: Summary) => `sva-summary-${s.profileName.replace(/[\\/:*?"<>|\s]+/g, "-")}-${s.from}-to-${s.to}.txt`;
