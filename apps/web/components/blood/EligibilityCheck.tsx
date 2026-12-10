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

const TQ: Record<TimedId, MessageKey> = {
  malaria: "blood.tq.malaria",
  typhoid: "blood.tq.typhoid",
  dengue: "blood.tq.dengue",
  tuberculosis: "blood.tq.tuberculosis",
  "major-surgery": "blood.tq.major-surgery",
  "minor-surgery": "blood.tq.minor-surgery",
  transfusion: "blood.tq.transfusion",
  delivery: "blood.tq.delivery",
  abortion: "blood.tq.abortion",
  breastfeeding: "blood.tq.breastfeeding",
  "vaccine-non-live": "blood.tq.vaccine-non-live",
  "vaccine-live": "blood.tq.vaccine-live",
  "vaccine-rabies": "blood.tq.vaccine-rabies",
  antibiotics: "blood.tq.antibiotics",
};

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

export type ResultLines = { heading: string; body: string; reasons: string[]; next: string | null; checks: string; decides: string; all: string[]; spoken: string };

// Every visible line of the result, in order. The spoken text is exactly these lines joined.
export function resultLines(result: EligibilityResult, t: TFunction, locale: LocaleCode): ResultLines {
  const may = result.outcome === "may_be_eligible";
  const heading = t(may ? "blood.outcome.may" : "blood.outcome.ask");
  const body = t(may ? "blood.outcome.mayBody" : result.reasons.length ? "blood.outcome.askBody" : "blood.incomplete");
  const reasons = result.reasons.map((r) => {
    const rule = RULES.find((x) => x.id === r.ruleId);
    const cite = rule ? ` ${t("blood.cite", { clause: rule.source.clause })}` : "";
    return `${reasonText(r, t, locale)}${cite}`;
  });
  const next = result.nextEligibleDate ? t("blood.nextDate", { date: formatDate(result.nextEligibleDate, locale, "UTC") }) : null;
  const checks = t("blood.checks", { list: result.centreChecks.map((c) => t(CHECK[c])).join(", ") });
  const decides = t("blood.centreDecides");
  const all = [heading, body, ...reasons, ...(next ? [next] : []), checks, decides];
  return { heading, body, reasons, next, checks, decides, all, spoken: all.join(" ") };
}

export function ResultCard({ result, t, locale, children }: { result: EligibilityResult; t: TFunction; locale: LocaleCode; children?: React.ReactNode }) {
  const l = resultLines(result, t, locale);
  return (
    <div className="blood-result" aria-live="polite">
      <h3 className="section-heading" tabIndex={-1}>
        {l.heading}
      </h3>
      <div className="ayu-caption" lang={locale}>
        <p>{l.body}</p>
        {l.reasons.length > 0 && (
          <ul>
            {l.reasons.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        )}
        {l.next && <p>{l.next}</p>}
        <p>{l.checks}</p>
        <p>
          <strong>{l.decides}</strong>
        </p>
      </div>
      {children}
    </div>
  );
}

type TimedForm = { answer: Tri | ""; date: string };
type Form = {
  sex: Sex | "";
  age: string;
  donated: Tri | "";
  lastDonation: string;
  weight: string;
  volume: "" | "350" | "450";
  hb: string;
  timed: Partial<Record<TimedId, TimedForm>>;
  permanent: Partial<Record<PermanentId, Tri | "">>;
};

const blank = (): Form => ({ sex: "", age: "", donated: "", lastDonation: "", weight: "", volume: "", hb: "", timed: {}, permanent: {} });

function toInput(f: Form): EligibilityInput {
  const timed: EligibilityInput["timed"] = {};
  for (const id of TIMED_IDS) {
    const a = f.timed[id];
    if (a && a.answer) timed[id] = { answer: a.answer, date: a.date || null };
  }
  const permanent: EligibilityInput["permanent"] = {};
  for (const id of PERMANENT_IDS) {
    const a = f.permanent[id];
    if (a) permanent[id] = a;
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

type StepId = "about" | "body" | "illness" | "procedures" | "women" | "longterm";
const STEP_TITLE: Record<StepId, MessageKey> = {
  about: "blood.step.about",
  body: "blood.step.body",
  illness: "blood.step.illness",
  procedures: "blood.step.procedures",
  women: "blood.step.women",
  longterm: "blood.step.longterm",
};
const STEP_TIMED: Record<"illness" | "procedures" | "women", TimedId[]> = {
  illness: ["malaria", "typhoid", "dengue", "tuberculosis"],
  procedures: ["major-surgery", "minor-surgery", "transfusion", "vaccine-non-live", "vaccine-live", "vaccine-rabies", "antibiotics"],
  women: ["delivery", "abortion", "breastfeeding"],
};

const stepsFor = (sex: Sex | ""): StepId[] => (sex === "male" ? ["about", "body", "illness", "procedures", "longterm"] : ["about", "body", "illness", "procedures", "women", "longterm"]);

function stepFields(s: StepId): string[] {
  if (s === "about") return ["sex", "age", "donated", "lastDonation"];
  if (s === "body") return ["weight", "volume", "hb"];
  if (s === "longterm") return PERMANENT_IDS.map((id) => `permanent.${id}`);
  return STEP_TIMED[s].map((id) => `timed.${id}`);
}

function Radios<V extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: V | ""; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <fieldset className="field">
      <legend className="field-label">{legend}</legend>
      {options.map(([v, label]) => (
        <label key={v} className="choice">
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Text({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input className="input" type="text" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="hint">{hint}</span>}
    </label>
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

export function EligibilityCheck() {
  const { t, locale } = useI18n();
  const { active } = useProfiles();
  const session = useSession();
  const tz = active?.timezone ?? "Asia/Kolkata";
  const [today] = useState(() => localDateIn(new Date(), tz));
  const [form, setForm] = useState<Form>(blank);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<EligibilityResult | null>(null);
  const [voice, setVoice] = useState<{ state: PlayerState; message: string }>({ state: "idle", message: "" });
  const root = useRef<HTMLDivElement>(null);
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        onState: (state, message) => setVoice({ state, message: message ?? "" }),
        speechHeaders: cloudSpeechHeaders,
        preferDeviceVoice: true,
      }),
  );
  // A profile switch (new session) or leaving the page silences the voice.
  useEffect(() => () => player.stop(), [player, session.id]);
  useEffect(() => {
    if (result) root.current?.querySelector<HTMLElement>(".blood-result h3")?.focus();
  }, [result]);

  const steps = stepsFor(form.sex);
  const last = steps.length;
  const id = steps[step] as StepId | undefined;
  const issues = checkInput(toInput(form), today);
  const valid = (s: StepId) => !stepFields(s).some((f) => issues.includes(f));
  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));
  const setTimed = (k: TimedId, p: Partial<TimedForm>) => setForm((f) => ({ ...f, timed: { ...f.timed, [k]: { answer: "", date: "", ...f.timed[k], ...p } } }));
  const setPerm = (k: PermanentId, v: Tri) => setForm((f) => ({ ...f, permanent: { ...f.permanent, [k]: v } }));

  const tri: [Tri, string][] = [
    ["no", t("blood.no")],
    ["yes", t("blood.yes")],
    ["unsure", t("blood.unsure")],
  ];

  const timedQ = (k: TimedId) => {
    const a = form.timed[k];
    const kind = TIMED[k].date;
    return (
      <div key={k} className="stack-item">
        <Radios name={`t-${k}`} legend={t(TQ[k], { period: period(t, k) })} value={a?.answer ?? ""} options={tri} onChange={(v) => setTimed(k, { answer: v })} />
        {a?.answer === "yes" && kind !== "none" && <DateField label={t(DATE_LABEL[kind])} value={a.date} max={today} onChange={(v) => setTimed(k, { date: v })} />}
      </div>
    );
  };

  const reviewRows = (): [string, string][] => {
    const triLabel = (v: Tri | "" | undefined) => (v === "yes" ? t("blood.yes") : v === "no" ? t("blood.no") : t("blood.unsure"));
    const rows: [string, string][] = [
      [t("blood.q.sex"), form.sex ? t(form.sex === "male" ? "blood.sex.male" : form.sex === "female" ? "blood.sex.female" : "blood.sex.unsure") : ""],
      [t("blood.q.age"), form.age],
      [t("blood.q.donated"), triLabel(form.donated) + (form.donated === "yes" && form.lastDonation ? `, ${formatDate(form.lastDonation, locale, "UTC")}` : "")],
      [t("blood.q.weight"), form.weight],
      [t("blood.q.volume"), form.volume ? t(form.volume === "350" ? "blood.volume.350" : "blood.volume.450") : ""],
      [t("blood.q.hb"), form.hb.trim() || t("blood.review.notGiven")],
    ];
    for (const k of steps.flatMap((s) => (s === "illness" || s === "procedures" || s === "women" ? STEP_TIMED[s] : []))) {
      const a = form.timed[k];
      if (a && a.answer && a.answer !== "no") rows.push([t(TQ[k], { period: period(t, k) }), triLabel(a.answer) + (a.answer === "yes" && a.date ? `, ${formatDate(a.date, locale, "UTC")}` : "")]);
    }
    for (const k of PERMANENT_IDS) {
      const a = form.permanent[k];
      if (a && a !== "no") rows.push([t("blood.pq", { topic: t(TOPIC[k]) }), triLabel(a)]);
    }
    return rows;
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

  const reviewing = step >= last;
  return (
    <section className="card glass" aria-label={t("blood.check.title")} ref={root}>
      <h2 className="section-heading">{t("blood.check.title")}</h2>
      <p className="hint">{t("blood.intro")}</p>
      <p className="hint">{t("blood.check.source")}</p>
      <p className="row-meta">{t("blood.stepOf", { at: Math.min(step + 1, last + 1), of: last + 1 })}</p>
      <h3 className="section-heading">{reviewing ? t("blood.step.review") : t(STEP_TITLE[id as StepId])}</h3>
      <div className="form">
        {id === "about" && (
          <>
            <Radios
              name="sex"
              legend={t("blood.q.sex")}
              value={form.sex}
              options={[
                ["male", t("blood.sex.male")],
                ["female", t("blood.sex.female")],
                ["unsure", t("blood.sex.unsure")],
              ]}
              onChange={(v) => set({ sex: v })}
            />
            <p className="hint">{t("blood.q.sexHint")}</p>
            <Text label={t("blood.q.age")} value={form.age} onChange={(v) => set({ age: v })} />
            <Radios name="donated" legend={t("blood.q.donated")} value={form.donated} options={tri} onChange={(v) => set({ donated: v })} />
            {form.donated === "yes" && <DateField label={t("blood.q.lastDonation")} value={form.lastDonation} max={today} onChange={(v) => set({ lastDonation: v })} />}
          </>
        )}
        {id === "body" && (
          <>
            <Text label={t("blood.q.weight")} value={form.weight} onChange={(v) => set({ weight: v })} />
            <Radios
              name="volume"
              legend={t("blood.q.volume")}
              value={form.volume}
              options={[
                ["350", t("blood.volume.350")],
                ["450", t("blood.volume.450")],
              ]}
              onChange={(v) => set({ volume: v })}
            />
            <Text label={t("blood.q.hb")} hint={t("blood.q.hbHint")} value={form.hb} onChange={(v) => set({ hb: v })} />
          </>
        )}
        {(id === "illness" || id === "procedures" || id === "women") && STEP_TIMED[id].map(timedQ)}
        {id === "longterm" &&
          PERMANENT_IDS.map((k) => (
            <Radios key={k} name={`p-${k}`} legend={t("blood.pq", { topic: t(TOPIC[k]) })} value={form.permanent[k] ?? ""} options={tri} onChange={(v) => setPerm(k, v)} />
          ))}
        {reviewing && (
          <>
            <dl className="receipt-field">
              {reviewRows().map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="hint">{t("blood.review.noOthers")}</p>
          </>
        )}
      </div>
      <div className="actions">
        {step > 0 && (
          <button type="button" className="button" onClick={() => setStep(step - 1)}>
            {t("blood.back")}
          </button>
        )}
        {reviewing ? (
          <button type="button" className="button button-primary" disabled={issues.length > 0} onClick={check}>
            {t("blood.seeResult")}
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={!valid(id as StepId)} onClick={() => setStep(step + 1)}>
            {step === last - 1 ? t("blood.toReview") : t("blood.next")}
          </button>
        )}
      </div>
    </section>
  );
}
