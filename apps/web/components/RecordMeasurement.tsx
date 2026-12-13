"use client";

import { Activity, ArrowRight, CalendarDays, Check, Clock, Droplet, Heart, HeartPulse, PencilLine, Plus, Ruler, Scale, Tag, Thermometer, Wind } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { type Observation, ObservationRejected } from "@/lib/db/observations";
import type { MeasurementTask } from "@/lib/db/plans";
import { addDays, fmtDate, localDateIn } from "@/lib/plan/dates";
import { convertTemp, draftObservation, fmtValue, KIND_UNITS, type MetricKind, metricKind, type ObservationDraft, OTHER, UNITS } from "@/lib/plan/observation";
import { localTimeIn } from "@/lib/plan/occurrences";
import { type Session, StaleSessionError } from "@/lib/session/session";
import { useProfiles } from "./ProfileProvider";
import { IconInput, Sheet, Steps } from "./ui/Sheet";
import styles from "./RecordMeasurement.module.css";

const RECENT_DAYS = 7;
// Quick picks for common home readings; the user still enters the value and unit exactly.
const PRESETS = ["Blood pressure", "Blood sugar", "Weight", "Temperature", "Pulse", "Oxygen"];
// Stored metric names stay English; only the quick-pick label is translated.
const PRESET_KEY: Record<string, MessageKey> = {
  "Blood pressure": "today.measure.preset.bloodPressure",
  "Blood sugar": "today.measure.preset.bloodSugar",
  Weight: "today.measure.preset.weight",
  Temperature: "today.measure.preset.temperature",
  Pulse: "today.measure.preset.pulse",
  Oxygen: "today.measure.preset.oxygen",
};
// Thermometer slider span per scale; the same body range in both units.
const TEMP_RANGE = { "°C": [34, 42, 37], "°F": [93.2, 107.6, 98.6] } as const;

type Form = { what: string; metricOther: string; valueRaw: string; sys: string; dia: string; unit: string; unitOther: string; date: string; time: string; context: string };
type Data = { profileId: string; tasks: MeasurementTask[]; recent: Observation[] };

const blank = (tz: string, now: Date): Form => ({
  what: "",
  metricOther: "",
  valueRaw: "",
  sys: "",
  dia: "",
  unit: "",
  unitOther: "",
  date: localDateIn(now, tz),
  time: localTimeIn(now, tz),
  context: "",
});

// Choosing a metric resets the reading and preselects the unit its devices show.
const forMetric = (name: string, value?: string, unit?: string | null): Partial<Form> => {
  const k = metricKind(name);
  if (value !== undefined) {
    // Preserve the exact spoken unit, even when its casing differs from a preset.
    const [sys, dia = ""] = value.split("/");
    const listed = (k ? KIND_UNITS[k] : UNITS) as readonly string[];
    const custom = !!unit && !listed.includes(unit);
    return {
      valueRaw: value, sys: k === "bp" ? sys : "", dia: k === "bp" ? dia : "",
      unit: custom ? OTHER : unit ?? "", unitOther: custom ? unit : "",
    };
  }
  return { valueRaw: "", sys: "", dia: "", unit: k ? KIND_UNITS[k][0] : "", unitOther: "" };
};

const fmtWhen = (o: { measuredAt: string; measuredLocalDate: string }, tz: string) => `${fmtDate(o.measuredLocalDate)}, ${localTimeIn(new Date(o.measuredAt), tz)}`;

export function RecordMeasurement({
  embeddedFormOnly = false,
  initialTaskId,
  initialValue,
  initialUnit,
  onDone,
}: {
  embeddedFormOnly?: boolean;
  initialTaskId?: string;
  initialValue?: string;
  initialUnit?: string | null;
  onDone?: () => void;
} = {}) {
  const { active, plans, observations, session: manager } = useProfiles();
  const t = useT();
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [step, setStep] = useState(1);
  const [issues, setIssues] = useState<string[]>([]);
  // Preview of the exact entry; the id is fixed here so a repeated Save writes nothing.
  // It keeps the session it was built in and saves only for that session's profile.
  const [preview, setPreview] = useState<{ draft: ObservationDraft; id: string; s: Session } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A profile switch closes the form and preview so they cannot be saved for another profile.
  const [shownFor, setShownFor] = useState(active?.id);
  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setForm(null);
    setPreview(null);
    setIssues([]);
    setNotice(null);
    setError(null);
  }

  const load = useCallback(async () => {
    if (!plans || !observations || !active) return null;
    const [tasks, recent] = await Promise.all([plans.listMeasurementTasks(active.id), observations.list(active.id)]);
    return { profileId: active.id, tasks, recent };
  }, [plans, observations, active]);

  useEffect(() => {
    let live = true;
    load().then(
      (d) => {
        if (!live || !d) return;
        setData(d);
        if (embeddedFormOnly && active && d.profileId === active.id) {
          const hasTask = Boolean(initialTaskId && d.tasks.some((x) => x.id === initialTaskId));
          const task = hasTask ? d.tasks.find((x) => x.id === initialTaskId) : undefined;
          setForm((prev) => prev ?? { ...blank(active.timezone, new Date()), ...(task ? { what: task.id, ...forMetric(task.metric, initialValue, initialUnit) } : {}) });
          if (hasTask) setStep(2);
        }
      },
      () => live && setError(t("today.measure.loadError")),
    );
    return () => {
      live = false;
    };
  }, [load, t, embeddedFormOnly, initialTaskId, active, initialValue, initialUnit]);

  if (!active || !observations || !data || data.profileId !== active.id) return null;
  const tz = active.timezone;
  const since = addDays(localDateIn(new Date(), tz), -(RECENT_DAYS - 1));
  const recent = data.recent.filter((o) => o.measuredLocalDate >= since);
  const change = (p: Partial<Form>) => form && setForm({ ...form, ...p });

  const task = form ? (data.tasks.find((x) => x.id === form.what) ?? null) : null;
  const metricName = task
    ? task.metric
    : form?.metricOther.trim() || t("today.measure.fallback");
  const kind: MetricKind | null = form && form.what !== "" ? metricKind(task ? task.metric : form.metricOther) : null;

  const check = () => {
    if (!form) return;
    const r = draftObservation(
      {
        metric: task ? task.metric : form.metricOther,
        taskId: task?.id ?? null,
        valueRaw: kind === "bp" ? `${form.sys.trim()}/${form.dia.trim()}` : form.valueRaw,
        unit: form.unit,
        unitOther: form.unitOther,
        date: form.date,
        time: form.time,
        context: form.context,
        timeZone: tz,
      },
      new Date(),
      t,
    );
    if (r.ok) {
      setIssues([]);
      setPreview({ draft: r.draft, id: crypto.randomUUID(), s: manager.current() });
    } else setIssues(r.issues);
  };

  const save = async () => {
    if (!preview) return;
    const s = preview.s;
    try {
      const r = await manager.commit(s, (pid) => observations.record({ activeProfileId: pid, draft: preview.draft, id: preview.id, now: new Date() }));
      const savedMessage = r.created ? t("today.measure.saved") : t("today.measure.already");
      setError(null);
      setPreview(null);
      setForm(null);
      if (embeddedFormOnly) {
        toast(savedMessage);
        onDone?.();
        return;
      }
      setNotice(savedMessage);
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setError(
        e instanceof ObservationRejected
          ? t("today.measure.notSaved", { reason: e.reason })
          : t("today.measure.saveError"),
      );
      setPreview(null);
    }
    const d = await manager.guard(s, load()).catch(() => null);
    if (d) setData(d);
  };

  const d = preview?.draft;
  const close = () => {
    setPreview(null);
    setForm(null);
    setIssues([]);
  };
  const step1Ok = !!form && form.what !== "" && (form.what !== OTHER || form.metricOther.trim() !== "");
  const step2Ok =
    !!form &&
    (kind === "bp" ? form.sys.trim() !== "" && form.dia.trim() !== "" : form.valueRaw.trim() !== "") &&
    form.unit !== "" &&
    (form.unit !== OTHER || form.unitOther.trim() !== "");

  const formContent = form && (
    <>
      <Steps at={d ? 4 : step} of={4} />
      {!d && step === 1 && (
        <div className="form">
          <p className="step-question">{t("today.measure.whatMeasured")}</p>
          <div
            className="option-grid"
            role="radiogroup"
            aria-label={t("today.measure.whatMeasured")}
          >
            {data.tasks.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={form.what === x.id} className="option-tile" onClick={() => change({ what: x.id, ...forMetric(x.metric, initialValue, initialUnit) })}>
                {metricIcon(x.metric)}
                <span>{x.metric}</span>
              </button>
            ))}
            {PRESETS.filter((m) => !data.tasks.some((x) => x.metric.trim().toLowerCase() === m.toLowerCase())).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={form.what === OTHER && form.metricOther === m}
                className="option-tile"
                onClick={() => change({ what: OTHER, metricOther: m, ...forMetric(m, initialValue, initialUnit) })}
              >
                {metricIcon(m)}
                <span>{t(PRESET_KEY[m])}</span>
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={form.what === OTHER && !PRESETS.includes(form.metricOther)}
              className="option-tile"
              onClick={() => change({ what: OTHER, metricOther: "", ...forMetric("", initialValue, initialUnit) })}
            >
              <PencilLine size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>{t("today.measure.other")}</span>
            </button>
          </div>
          {form.what === OTHER && !PRESETS.includes(form.metricOther) && (
            <IconInput icon={metricIcon(form.metricOther)}>
              <input
                className="input"
                aria-label={t("today.measure.nameAria")}
                placeholder={t("today.measure.namePlaceholder")}
                value={form.metricOther}
                onChange={(e) => change({ metricOther: e.target.value })}
              />
            </IconInput>
          )}
          <div className="sheet-actions">
            <button type="button" className="button button-primary button-large" disabled={!step1Ok} onClick={() => setStep(2)}>
              {t("today.measure.next")}
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {!d && step === 2 && (
        <div className="form">
          <p className="step-question">
            {t("today.measure.readingFor", { metric: metricName })}
          </p>
{kind === "bp" ? (
            <div className={styles.bp}>
              <label className={styles.bpField}>
                <span className="field-label">{t("today.measure.systolic")}</span>
                <input autoFocus className="input input-hero" inputMode="numeric" autoComplete="off" placeholder="0" value={form.sys} onChange={(e) => change({ sys: e.target.value })} />
              </label>
              <span className={styles.bpSlash} aria-hidden="true">/</span>
              <label className={styles.bpField}>
                <span className="field-label">{t("today.measure.diastolic")}</span>
                <input className="input input-hero" inputMode="numeric" autoComplete="off" placeholder="0" value={form.dia} onChange={(e) => change({ dia: e.target.value })} />
              </label>
            </div>
          ) : (
            <input
              id="obs-value"
              // Focus the reading as soon as the step opens, so typing goes straight in.
              autoFocus
              className="input input-hero"
              inputMode="decimal"
              autoComplete="off"
              aria-label={t("today.measure.valueAria")}
              placeholder="0"
              value={form.valueRaw}
              onChange={(e) => change({ valueRaw: e.target.value })}
            />
          )}
          {kind === "temp" && (form.unit === "°C" || form.unit === "°F") && <TempSlider form={form} change={change} label={t("today.measure.tempSlider")} />}
          {kind && KIND_UNITS[kind].length === 1 && initialValue === undefined ? (
            <p className={styles.unitFixed}>{form.unit}</p>
          ) : (
            <>
              <p className="field-label">{t("today.measure.unitLabel")}</p>
              <div className="chip-row" role="radiogroup" aria-label={t("today.measure.unitAria")}>
                {(kind ? KIND_UNITS[kind] : UNITS).map((u) => (
                  <button
                    key={u}
                    type="button"
                    role="radio"
                    aria-checked={form.unit === u}
                    className="chip"
                    onClick={() => change(kind === "temp" && (form.unit === "°C" || form.unit === "°F") && form.unit !== u && (u === "°C" || u === "°F") ? { unit: u, valueRaw: convertTemp(form.valueRaw, u) } : { unit: u })}
                  >
                    {u}
                  </button>
                ))}
                {(!kind || initialValue !== undefined) && (
                  <button type="button" role="radio" aria-checked={form.unit === OTHER} className="chip" onClick={() => change({ unit: OTHER })}>
                    {t("today.measure.unitOther")}
                  </button>
                )}
              </div>
              {form.unit === OTHER && (
                <IconInput icon={<Ruler size={18} strokeWidth={1.75} />}>
                  <input
                    className="input"
                    aria-label={t("today.measure.unitExactAria")}
                    placeholder={t("today.measure.unitExactPlaceholder")}
                    value={form.unitOther}
                    onChange={(e) => change({ unitOther: e.target.value })}
                  />
                </IconInput>
              )}
            </>
          )}
          <p className="hint">{t(kind === "temp" ? "today.measure.exactTemp" : "today.measure.exact")}</p>
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={() => setStep(1)}>
              {t("today.measure.back")}
            </button>
            <button type="button" className="button button-primary button-large" disabled={!step2Ok} onClick={() => setStep(3)}>
              {t("today.measure.next")}
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {!d && step === 3 && (
        <div className="form">
          <p className="step-question">{t("today.measure.whenQuestion")}</p>
          <div className="field-pair">
            <IconInput icon={<CalendarDays size={18} strokeWidth={1.75} />}>
              <input
                type="date"
                className="input"
                aria-label={t("today.measure.dateAria")}
                value={form.date}
                onChange={(e) => change({ date: e.target.value })}
              />
            </IconInput>
            <IconInput icon={<Clock size={18} strokeWidth={1.75} />}>
              <input
                type="time"
                className="input"
                aria-label={t("today.measure.timeAria")}
                value={form.time}
                onChange={(e) => change({ time: e.target.value })}
              />
            </IconInput>
          </div>
          <p className="hint">{t("today.measure.zone", { tz })}</p>
          <label className="field-label" htmlFor="obs-context">
            {t("today.measure.noteOptional")}
          </label>
          <IconInput icon={<Tag size={18} strokeWidth={1.75} />}>
            <input
              id="obs-context"
              className="input"
              placeholder={t("today.measure.notePlaceholder")}
              value={form.context}
              onChange={(e) => change({ context: e.target.value })}
            />
          </IconInput>
          {issues.length > 0 && (
            <ul className="problems" role="alert">
              {issues.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={() => setStep(2)}>
              {t("today.measure.back")}
            </button>
            <button type="button" className="button button-primary button-large" onClick={check}>
              {t("today.measure.review")}
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {d && (
        <div
          className="form"
          role="group"
          aria-label={t("today.measure.checkAria")}
        >
          <p className="big-figure">
            <span className="figure">{fmtValue(d)}</span>
            <span className="row-meta">{d.metric}</span>
          </p>
          <dl className="receipt-fields">
            <div className="receipt-field">
              <dt>{t("today.measure.savingFor")}</dt>
              <dd>{active.displayName}</dd>
            </div>
            <div className="receipt-field">
              <dt>{t("today.measure.whenLabel")}</dt>
              <dd>
                {fmtWhen(d, tz)} ({tz})
              </dd>
            </div>
            <div className="receipt-field">
              <dt>{t("today.measure.note")}</dt>
              <dd>
                {d.context ?? (
                  <span className="muted">
                    {t("today.measure.notGiven")}
                  </span>
                )}
              </dd>
            </div>
          </dl>
          <p className="hint">{t("today.measure.selfNote")}</p>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={() => setPreview(null)}>
              {t("today.measure.edit")}
            </button>
            <button type="button" className="button button-primary button-large" onClick={() => void save()}>
              <Check size={18} strokeWidth={2} aria-hidden="true" />
              {t("today.measure.save")}
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (embeddedFormOnly) return formContent;

  return (
    <>
      <div className="card-head">
        <h3 className="section-heading">{t("today.page.measurements")}</h3>
        <button
          type="button"
          className="button button-glass button-small"
          onClick={() => {
            setNotice(null);
            setError(null);
            setStep(1);
            setForm(blank(tz, new Date()));
          }}
        >
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("today.measure.add")}
        </button>
      </div>
      {recent.length === 0 ? (
        <p className="empty-inline">
          <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("today.measure.emptyRecent", { days: RECENT_DAYS })}
        </p>
      ) : (
        <ul className="rows">
          {recent.map((o) => (
            <li key={o.id} className="row">
              <span className="row-title">
                {o.metric} · <span className="figure">{fmtValue(o)}</span>
              </span>
              <span className="state">{t("today.state.selfReported")}</span>
              <span className="row-meta">{[fmtWhen(o, tz), o.context].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="hint" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}

      {form && (
        <Sheet
          title={
            d ? t("today.measure.sheetCheck") : t("today.measure.sheetRecord")
          }
          icon={<Activity size={20} strokeWidth={1.75} />}
          onClose={close}
        >
          {formContent}
        </Sheet>
      )}
    </>
  );
}

// A thermometer-style slider that writes into the same reading box; neutral colour, no bands or labels.
function TempSlider({ form, change, label }: { form: Form; change: (p: Partial<Form>) => void; label: string }) {
  const [min, max, rest] = TEMP_RANGE[form.unit as "°C" | "°F"];
  const n = Number(form.valueRaw);
  const v = form.valueRaw.trim() !== "" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : rest;
  return (
    <div className={styles.thermo}>
      <span className={styles.bulb} aria-hidden="true" />
      <input
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={0.1}
        value={v}
        aria-label={label}
        aria-valuetext={`${v.toFixed(1)} ${form.unit}`}
        style={{ "--fill": `${((v - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(e) => change({ valueRaw: Number(e.target.value).toFixed(1) })}
      />
      <span className={styles.scale} aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </span>
    </div>
  );
}

const KIND_ICON: Record<MetricKind, typeof Activity> = { bp: HeartPulse, sugar: Droplet, weight: Scale, temp: Thermometer, pulse: Heart, oxygen: Wind };

function metricIcon(name: string) {
  const k = metricKind(name);
  if (value !== undefined) {
    // Preserve the exact spoken unit, even when its casing differs from a preset.
    const [sys, dia = ""] = value.split("/");
    const listed = (k ? KIND_UNITS[k] : UNITS) as readonly string[];
    const custom = !!unit && !listed.includes(unit);
    return {
      valueRaw: value, sys: k === "bp" ? sys : "", dia: k === "bp" ? dia : "",
      unit: custom ? OTHER : unit ?? "", unitOther: custom ? unit : "",
    };
  }
  const Icon = k ? KIND_ICON[k] : Activity;
  return <Icon size={20} strokeWidth={1.75} aria-hidden="true" />;
}
