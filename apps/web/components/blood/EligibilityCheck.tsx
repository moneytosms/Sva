"use client";

import { useEffect, useRef, useState } from "react";
import {
  checkInput,
  type EligibilityInput,
  type EligibilityResult,
  evaluateEligibility,
  parseNum,
  PERMANENT_IDS,
  type PermanentId,
  type Reason,
  RULES,
  type Sex,
  TIMED,
  TIMED_IDS,
  type TimedId,
  type Tri,
  type Volume,
} from "@/lib/blood/eligibility";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate, type TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import { localDateIn } from "@/lib/plan/dates";
import { cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { useProfiles, useSession } from "../ProfileProvider";
import styles from "./blood.module.css";

const TOPIC: Record<TimedId | PermanentId, MessageKey> = {
  malaria: "blood.topic.malaria",
  typhoid: "blood.topic.typhoid",
  dengue: "blood.topic.dengue",
  tuberculosis: "blood.topic.tuberculosis",
  "major-surgery": "blood.topic.major-surgery",
  "minor-surgery": "blood.topic.minor-surgery",
  transfusion: "blood.topic.transfusion",
  delivery: "blood.topic.delivery",
  abortion: "blood.topic.abortion",
  breastfeeding: "blood.topic.breastfeeding",
  "vaccine-non-live": "blood.topic.vaccine-non-live",
  "vaccine-live": "blood.topic.vaccine-live",
  "vaccine-rabies": "blood.topic.vaccine-rabies",
  antibiotics: "blood.topic.antibiotics",
  malignancy: "blood.topic.malignancy",
  allergic: "blood.topic.allergic",
  kidney: "blood.topic.kidney",
  autoimmune: "blood.topic.autoimmune",
  bleeding: "blood.topic.bleeding",
  "hiv-hbv-hcv": "blood.topic.hiv-hbv-hcv",
};

const REASON: Record<TimedId | "age-min" | "age-max" | "age-first-time" | "weight-350" | "weight-450" | "interval-male" | "interval-female" | "interval-needs-sex" | "interval-unsure" | "hb-min", MessageKey> = {
  "age-min": "blood.reason.age-min",
  "age-max": "blood.reason.age-max",
  "age-first-time": "blood.reason.age-first-time",
  "weight-350": "blood.reason.weight-350",
  "weight-450": "blood.reason.weight-450",
  "interval-male": "blood.reason.interval-male",
  "interval-female": "blood.reason.interval-female",
  "interval-needs-sex": "blood.reason.interval-needs-sex",
  "interval-unsure": "blood.reason.interval-unsure",
  "hb-min": "blood.reason.hb-min",
  malaria: "blood.reason.malaria",
  typhoid: "blood.reason.typhoid",
  dengue: "blood.reason.dengue",
  tuberculosis: "blood.reason.tuberculosis",
  "major-surgery": "blood.reason.major-surgery",
  "minor-surgery": "blood.reason.minor-surgery",
  transfusion: "blood.reason.transfusion",
  delivery: "blood.reason.delivery",
  abortion: "blood.reason.abortion",
  breastfeeding: "blood.reason.breastfeeding",
  "vaccine-non-live": "blood.reason.vaccine-non-live",
  "vaccine-live": "blood.reason.vaccine-live",
  "vaccine-rabies": "blood.reason.vaccine-rabies",
  antibiotics: "blood.reason.antibiotics",
};

const CHECK: Record<string, MessageKey> = {
  "blood-pressure": "blood.check.blood-pressure",
  pulse: "blood.check.pulse",
  temperature: "blood.check.temperature",
  haemoglobin: "blood.check.haemoglobin",
  "last-meal": "blood.check.last-meal",
};

const DATE_LABEL = {
  recovery: "blood.date.recovery",
  cure: "blood.date.cure",
  event: "blood.date.event",
  lastDose: "blood.date.lastDose",
} as const satisfies Record<string, MessageKey>;

const isTimed = (id: string): id is TimedId => (TIMED_IDS as readonly string[]).includes(id);
const isPermanent = (id: string): id is PermanentId => (PERMANENT_IDS as readonly string[]).includes(id);

function period(t: TFunction, id: TimedId): string {
  const { n, unit } = TIMED[id];
  return unit === "days" ? t("blood.unit.days", { count: n }) : t("blood.unit.months", { count: n });
}

function reasonText(r: Reason, t: TFunction, locale: LocaleCode): string {
  const vars: Record<string, string | number> = { ...r.params };
  for (const k of ["until", "last"]) if (typeof vars[k] === "string") vars[k] = formatDate(vars[k], locale, "UTC");
  if (isPermanent(r.ruleId)) return t(r.params.answer === "unsure" ? "blood.reason.unsure" : "blood.reason.permanent", { topic: t(TOPIC[r.ruleId]) });
  if (isTimed(r.ruleId)) {
    if (r.params.answer === "unsure") return t("blood.reason.unsure", { topic: t(TOPIC[r.ruleId]) });
    return t(REASON[r.ruleId], { ...vars, period: period(t, r.ruleId) });
  }
  return t(REASON[r.ruleId], vars);
}

export type ResultLines = {
  heading: string;
  body: string;
  reasons: string[];
  next: string | null;
  decides: string;
  // Always-visible lines in order. The spoken text is exactly these lines joined.
  all: string[];
  spoken: string;
  // Collapsed under "Sources" and "What the centre checks"; not read aloud.
  sources: string[];
  checks: string;
};

export function resultLines(result: EligibilityResult, t: TFunction, locale: LocaleCode): ResultLines {
  const may = result.outcome === "may_be_eligible";
  const heading = t(may ? "blood.outcome.may" : "blood.outcome.ask");
  const body = t(may ? "blood.outcome.mayBody" : result.reasons.length ? "blood.outcome.askBody" : "blood.incomplete");
  const reasons = result.reasons.map((r) => reasonText(r, t, locale));
  const sources = result.reasons.flatMap((r) => {
    const rule = RULES.find((x) => x.id === r.ruleId);
    return rule ? [t("blood.cite", { clause: rule.source.clause })] : [];
  });
  const next = result.nextEligibleDate ? t("blood.nextDate", { date: formatDate(result.nextEligibleDate, locale, "UTC") }) : null;
  const checks = t("blood.checks", { list: result.centreChecks.map((c) => t(CHECK[c])).join(", ") });
  const decides = t("blood.centreDecides");
  const all = [heading, body, ...(next ? [next] : []), ...reasons, decides];
  return { heading, body, reasons, next, decides, all, spoken: all.join(" "), sources, checks };
}

export function ResultCard({ result, t, locale, children }: { result: EligibilityResult; t: TFunction; locale: LocaleCode; children?: React.ReactNode }) {
  const l = resultLines(result, t, locale);
  return (
    <div className="blood-result" aria-live="polite">
      <h3 className={styles.outcome} tabIndex={-1}>
        {l.heading}
      </h3>
      <div className="ayu-caption" lang={locale}>
        <p>{l.body}</p>
        {l.next && <p className={styles.next}>{l.next}</p>}
        {l.reasons.length > 0 && (
          <ul className={styles.reasons}>
            {l.reasons.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        )}
        <p className={styles.decides}>
          <strong>{l.decides}</strong>
        </p>
      </div>
      {l.sources.length > 0 && (
        <details className={styles.more}>
          <summary>{t("blood.sources")}</summary>
          {l.sources.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </details>
      )}
      <details className={styles.more}>
        <summary>{t("blood.centreChecks")}</summary>
        <p>{l.checks}</p>
      </details>
      {children}
    </div>
  );
}

type GroupId = "illness" | "procedures" | "women" | "longterm";
// none: "None of these" ticked. unsure: "Not sure" ticked. yes: ticked items with their event date (or "").
type Group = { none: boolean; unsure: boolean; yes: Record<string, string> };
type Form = {
  sex: Sex | "";
  age: string;
  donated: Tri | "";
  lastDonation: string;
  weight: string;
  volume: "" | "350" | "450";
  hb: string;
  groups: Partial<Record<GroupId, Group>>;
};

export const blank = (): Form => ({ sex: "", age: "", donated: "", lastDonation: "", weight: "", volume: "", hb: "", groups: {} });

const GROUP_IDS: Record<GroupId, readonly (TimedId | PermanentId)[]> = {
  illness: ["malaria", "typhoid", "dengue", "tuberculosis"],
  procedures: ["major-surgery", "minor-surgery", "transfusion", "vaccine-non-live", "vaccine-live", "vaccine-rabies", "antibiotics"],
  women: ["delivery", "abortion", "breastfeeding"],
  longterm: PERMANENT_IDS,
};
const GROUP_Q: Record<GroupId, MessageKey> = {
  illness: "blood.g.illness",
  procedures: "blood.g.procedures",
  women: "blood.g.women",
  longterm: "blood.g.longterm",
};

type ScreenId = "sex" | "age" | "donated" | "lastDonation" | "weight" | "volume" | "hb" | GroupId;

const screensFor = (f: Form): ScreenId[] => [
  "sex",
  "age",
  "donated",
  ...(f.donated === "yes" ? (["lastDonation"] as const) : []),
  "weight",
  "volume",
  "hb",
  "illness",
  "procedures",
  ...(f.sex === "male" ? [] : (["women"] as const)),
  "longterm",
];

export function toInput(f: Form): EligibilityInput {
  const timed: EligibilityInput["timed"] = {};
  const permanent: EligibilityInput["permanent"] = {};
  for (const gid of screensFor(f)) {
    const g = f.groups[gid as GroupId];
    if (!g || !(g.none || g.unsure || Object.keys(g.yes).length)) continue;
    for (const id of GROUP_IDS[gid as GroupId]) {
      const answer: Tri = g.none ? "no" : id in g.yes ? "yes" : g.unsure ? "unsure" : "no";
      if (isPermanent(id)) permanent[id] = answer;
      else timed[id as TimedId] = { answer, date: answer === "yes" ? g.yes[id] || null : null };
    }
  }
  const volume: Volume | null = f.volume === "350" ? 350 : f.volume === "450" ? 450 : null;
  return {
    sex: f.sex || null,
    age: parseNum(f.age),
    donated: f.donated || null,
    lastDonation: f.donated === "yes" && f.lastDonation ? f.lastDonation : null,
    weightKg: parseNum(f.weight),
    volume,
    hb: parseNum(f.hb),
    timed,
    permanent,
  };
}

function screenFields(s: ScreenId): string[] {
  if (s === "longterm") return PERMANENT_IDS.map((id) => `permanent.${id}`);
  if (s === "illness" || s === "procedures" || s === "women") return GROUP_IDS[s].map((id) => `timed.${id}`);
  return [s];
}

const QUESTION: Record<Exclude<ScreenId, GroupId>, MessageKey> = {
  sex: "blood.q.sex",
  age: "blood.q.age",
  donated: "blood.q.donated",
  lastDonation: "blood.q.lastDonation",
  weight: "blood.q.weight",
  volume: "blood.q.volume",
  hb: "blood.q.hb",
};

function Radios<V extends string>({ name, labelledBy, value, options, onChange }: { name: string; labelledBy: string; value: V | ""; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <fieldset className={`field ${styles.choices}`} aria-labelledby={labelledBy}>
      {options.map(([v, label]) => (
        <label key={v} className={`choice ${styles.big}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function NumField({ labelledBy, unit, mode, value, onChange }: { labelledBy: string; unit: string; mode: "numeric" | "decimal"; value: string; onChange: (v: string) => void }) {
  return (
    <div className={styles.numRow}>
      <input className="input" type="text" inputMode={mode} autoComplete="off" aria-labelledby={labelledBy} value={value} onChange={(e) => onChange(e.target.value)} />
      <span className={styles.unit} aria-hidden="true">
        {unit}
      </span>
    </div>
  );
}

function DateField({ label, value, max, onChange }: { label: string; value: string; max: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input className="input" type="date" max={max} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function EligibilityCheck({ onExit }: { onExit?: () => void }) {
  const { t, locale } = useI18n();
  const { active, session: manager } = useProfiles();
  const session = useSession();
  const tz = active?.timezone ?? "Asia/Kolkata";
  const [today] = useState(() => localDateIn(new Date(), tz));
  const [form, setForm] = useState<Form>(blank);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<EligibilityResult | null>(null);
  const [voice, setVoice] = useState<{ state: PlayerState; message: string }>({ state: "idle", message: "" });
  const root = useRef<HTMLElement>(null);
  const moved = useRef(false);
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        onState: (state, message) => setVoice({ state, message: message ?? "" }),
        speechHeaders: () => cloudSpeechHeaders(manager.current().profileId),
        preferDeviceVoice: true,
      }),
  );
  // A profile switch (new session) or leaving the page silences the voice.
  useEffect(() => () => player.stop(), [player, session.id]);
  useEffect(() => {
    if (result) root.current?.querySelector<HTMLElement>(".blood-result h3")?.focus();
  }, [result]);
  // Move focus to the new question so keyboard and screen reader users land on it. Not on first paint.
  useEffect(() => {
    if (moved.current) root.current?.querySelector<HTMLElement>("[data-question]")?.focus();
    moved.current = true;
  }, [step]);

  const screens = screensFor(form);
  const total = screens.length;
  const id = screens[Math.min(step, total - 1)];
  const issues = checkInput(toInput(form), today);
  const valid = !screenFields(id).some((f) => issues.includes(f));
  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));
  const setGroup = (gid: GroupId, fn: (g: Group) => Group) =>
    setForm((f) => ({ ...f, groups: { ...f.groups, [gid]: fn(f.groups[gid] ?? { none: false, unsure: false, yes: {} }) } }));

  const tri: [Tri, string][] = [
    ["no", t("blood.no")],
    ["yes", t("blood.yes")],
    ["unsure", t("blood.unsure")],
  ];

  const topicLabel = (k: TimedId | PermanentId) => (isTimed(k) && TIMED[k].n > 0 ? t("blood.within", { topic: t(TOPIC[k]), period: period(t, k) }) : t(TOPIC[k]));

  const checklist = (gid: GroupId) => {
    const g = form.groups[gid];
    return (
      <fieldset className={`field ${styles.choices}`} aria-labelledby="blood-q">
        <label className={`choice ${styles.big}`}>
          <input type="checkbox" checked={g?.none ?? false} onChange={() => setGroup(gid, (x) => ({ none: !x.none, unsure: false, yes: {} }))} />
          <span>{t("blood.none")}</span>
        </label>
        {GROUP_IDS[gid].map((k) => {
          const on = !!g && k in g.yes;
          const kind = isTimed(k) ? TIMED[k].date : "none";
          return (
            <div key={k} className="stack-item">
              <label className={`choice ${styles.big}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    setGroup(gid, (x) => {
                      const yes = { ...x.yes };
                      if (k in yes) delete yes[k];
                      else yes[k] = "";
                      return { none: false, unsure: x.unsure, yes };
                    })
                  }
                />
                <span>{topicLabel(k)}</span>
              </label>
              {on && kind !== "none" && <DateField label={t(DATE_LABEL[kind])} value={g?.yes[k] ?? ""} max={today} onChange={(v) => setGroup(gid, (x) => ({ ...x, yes: { ...x.yes, [k]: v } }))} />}
            </div>
          );
        })}
        <label className={`choice ${styles.big}`}>
          <input type="checkbox" checked={g?.unsure ?? false} onChange={() => setGroup(gid, (x) => ({ ...x, none: false, unsure: !x.unsure }))} />
          <span>{t("blood.unsure")}</span>
        </label>
      </fieldset>
    );
  };

  const check = () => setResult(evaluateEligibility(toInput(form), localDateIn(new Date(), tz)));
  const reset = () => {
    player.stop();
    setForm(blank());
    setStep(0);
    setResult(null);
  };

  if (result) {
    const lines = resultLines(result, t, locale);
    const busy = voice.state === "loading" || voice.state === "playing";
    return (
      <section className="card glass" aria-label={t("blood.check.title")} ref={root}>
        <ResultCard result={result} t={t} locale={locale}>
          <div className="actions">
            {busy ? (
              <button type="button" className="button" onClick={() => player.stop()}>
                {t("blood.readAloudStop")}
              </button>
            ) : (
              <button type="button" className="button" onClick={() => void player.speak(lines.spoken, locale, session.signal)}>
                {t("blood.readAloud")}
              </button>
            )}
            <span className="hint">{t("blood.readAloudNote")}</span>
          </div>
          {voice.message && <p className="notice">{voice.message}</p>}
        </ResultCard>
        <div className="actions">
          <button type="button" className="button" onClick={() => setResult(null)}>
            {t("blood.change")}
          </button>
          <button type="button" className="button" onClick={reset}>
            {t("blood.startOver")}
          </button>
        </div>
      </section>
    );
  }

  const question = id === "illness" || id === "procedures" || id === "women" || id === "longterm" ? t(GROUP_Q[id]) : t(QUESTION[id]);
  const lastScreen = step >= total - 1;
  return (
    <section className="card glass" aria-label={t("blood.check.title")} ref={root}>
      <div
        className={styles.progress}
        role="progressbar"
        aria-label={t("blood.progress", { at: step + 1, of: total })}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step + 1}
      >
        <span style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>
      <h3 className={styles.question} id="blood-q" tabIndex={-1} data-question>
        {question}
      </h3>
      {id === "sex" && (
        <Radios
          name="sex"
          labelledBy="blood-q"
          value={form.sex}
          options={[
            ["male", t("blood.sex.male")],
            ["female", t("blood.sex.female")],
            ["unsure", t("blood.sex.unsure")],
          ]}
          onChange={(v) => set({ sex: v })}
        />
      )}
      {id === "age" && <NumField labelledBy="blood-q" unit={t("blood.unit.years")} mode="numeric" value={form.age} onChange={(v) => set({ age: v })} />}
      {id === "donated" && <Radios name="donated" labelledBy="blood-q" value={form.donated} options={tri} onChange={(v) => set({ donated: v })} />}
      {id === "lastDonation" && (
        <input className="input" type="date" max={today} aria-labelledby="blood-q" value={form.lastDonation} onChange={(e) => set({ lastDonation: e.target.value })} />
      )}
      {id === "weight" && <NumField labelledBy="blood-q" unit={t("blood.unit.kg")} mode="numeric" value={form.weight} onChange={(v) => set({ weight: v })} />}
      {id === "volume" && (
        <Radios
          name="volume"
          labelledBy="blood-q"
          value={form.volume}
          options={[
            ["350", t("blood.volume.350")],
            ["450", t("blood.volume.450")],
          ]}
          onChange={(v) => set({ volume: v })}
        />
      )}
      {id === "hb" && <NumField labelledBy="blood-q" unit={t("blood.unit.gdl")} mode="decimal" value={form.hb} onChange={(v) => set({ hb: v })} />}
      {(id === "illness" || id === "procedures" || id === "women" || id === "longterm") && checklist(id)}
      <div className={styles.nav}>
        <button type="button" className="button" onClick={() => (step > 0 ? setStep(step - 1) : onExit?.())}>
          {t("blood.back")}
        </button>
        {lastScreen ? (
          <button type="button" className="button button-primary" disabled={issues.length > 0} onClick={check}>
            {t("blood.seeResult")}
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={!valid} onClick={() => setStep(step + 1)}>
            {t("blood.next")}
          </button>
        )}
      </div>
    </section>
  );
}
