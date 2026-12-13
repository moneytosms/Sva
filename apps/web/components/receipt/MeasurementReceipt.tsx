"use client";

import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { useState } from "react";
import { ApplyRejected } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { TFunction } from "@/lib/i18n/t";
import {
  buildMeasurement,
  EMPTY_MS,
  explainMeasurement,
  type MeasurementProposal,
  measurementBlockers,
  MS_FIELDS,
  msLabel,
  type MsField,
  type MsForm,
} from "@/lib/plan/measurement";
import { candidateRecord, type Method, rebaseEvidence } from "@/lib/plan/medication";
import { StaleSessionError } from "@/lib/session/session";
import { speakerLabel } from "../consultation/labels";
import { useProfiles, useSession } from "../ProfileProvider";
import { MeaningExplainer } from "../ui/HelpSheet";
import { ErrorState } from "../ui/StateView";
import { StepFlow } from "../ui/Steps";
import { RECEIPT_VERIFY_STEP, receiptStepDisabled } from "./receiptSteps";
import { selectionIn } from "./selection";

type Props = { transcript: TranscriptRevision; retained: boolean; lang: string; hidden?: boolean;
  guided?: { proposal: MeasurementProposal; onComplete: () => void; onBusy: (busy: boolean) => void };
};

const FREQ_KEYS: Record<"daily" | "twice_daily" | "weekly", MessageKey> = {
  daily: "receipt.freq.daily",
  twice_daily: "receipt.freq.twice",
  weekly: "receipt.freq.weekly",
};

const shown = (p: MeasurementProposal, k: MsField, t: TFunction): string | null =>
  k === "frequency" ? p.frequency.value && t(FREQ_KEYS[p.frequency.value]) : p[k].value;

export function MeasurementReceipt({ transcript, retained, lang, hidden = false, guided }: Props) {
  const { active, plans, session: manager } = useProfiles();
  const session = useSession();
  const t = useT();
  const initial = guided?.proposal;
  const [id] = useState<string>(() => initial?.id ?? crypto.randomUUID());
  const [form, setForm] = useState<MsForm>(() => initial ? {
    metric: initial.metric.value ?? "", timing: initial.timing.value ?? "", frequency: initial.frequency.value ?? "",
  } : EMPTY_MS);
  const [evidence, setEvidence] = useState<Partial<Record<MsField, Evidence>>>(() => initial
    ? Object.fromEntries(MS_FIELDS.flatMap((k) => initial[k].status === "present" && initial[k].evidence ? [[k, initial[k].evidence]] : []))
    : {});
  const [method, setMethod] = useState<Method | "">("");
  const [checks, setChecks] = useState<{ revision: number; fields: Set<MsField> }>({ revision: 0, fields: new Set() });
  // Field checks belong to one transcript revision; a new revision clears them.
  const attested = checks.revision === transcript.revision ? checks.fields : new Set<MsField>();
  const setAttested = (fields: Set<MsField>) => setChecks({ revision: transcript.revision, fields });
  const [hint, setHint] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  // Any change to values or evidence invalidates earlier field checks.
  const change = (patch: Partial<MsForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setAttested(new Set());
    setResult(null);
    setSaveError(null);
  };
  const link = (k: MsField) => {
    const e = selectionIn(transcript);
    if (!e) return setHint(t("receipt.common.selectInParagraph"));
    setHint(null);
    setEvidence((ev) => ({ ...ev, [k]: e }));
    setAttested(new Set());
    setResult(null);
    setSaveError(null);
  };
  const unlink = (k: MsField) => {
    setEvidence((ev) => Object.fromEntries(Object.entries(ev).filter(([f]) => f !== k)));
    setAttested(new Set());
    setSaveError(null);
  };

  const linked = rebaseEvidence(evidence, transcript);
  const parsed = buildMeasurement(id, form, linked);
  const proposal = parsed.success ? parsed.data : null;
  const verification = method && attested.size === MS_FIELDS.length ? { method, verifiedAt: new Date().toISOString(), attestedFields: [...attested] } : null;
  const problems = proposal ? measurementBlockers(transcript, proposal, verification, t) : [t("receipt.block.keepLimit")];
  const ready = !!proposal && !!verification && problems.length === 0;
  const [taskLead, taskTail] = t("receipt.ms.taskLine", { state: "\u0000" }).split("\u0000");
  const segs = new Map(transcript.segments.map((s) => [s.id, s]));

  const apply = async () => {
    if (!proposal || !verification || !plans || !active) return;
    guided?.onBusy(true);
    setBusy(true);
    setSaveError(null);
    try {
      const r = await manager.commit(session, (pid) =>
        plans.applyMeasurement({
          activeProfileId: pid,
          record: candidateRecord(transcript, proposal, 1, verification),
          transcript: retained ? null : transcript,
        }),
      );
      setSaved(true);
      guided?.onComplete();
      setResult(r.created ? t("receipt.ms.added", { name: active.displayName }) : t("receipt.common.alreadySaved"));
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      if (e instanceof ApplyRejected) setResult(explainMeasurement(e.reason, t));
      else setSaveError(e);
    } finally {
      guided?.onBusy(false);
      setBusy(false);
    }
  };

  const evidenceRow = (k: MsField) => {
    const e = linked[k];
    return (
      <div className="evidence-row">
        <button type="button" className="button" onClick={() => link(k)} aria-label={t("receipt.ms.useWordsFor", { label: msLabel(k, t) })}>
          {t("receipt.common.useWords")}
        </button>
        {e && (
          <>
            <q className="evidence-quote" lang={lang}>
              {e.quote}
            </q>
            <button type="button" className="link-button" onClick={() => unlink(k)} aria-label={t("receipt.ms.removeWordsFor", { label: msLabel(k, t) })}>
              {t("receipt.common.remove")}
            </button>
          </>
        )}
      </div>
    );
  };

  const reviewing = !saved;
  const onStep = (n: number) => !reviewing || step === n;
  const steps = [t("consultationFlow.ms.step1"), t("consultationFlow.ms.step2"), t("consultationFlow.ms.step3")];
  const confirmStep = steps.length - 1;
  const confirmSummary = proposal && (
    <>
      {active && <p className="hint">{t("consultationFlow.ms.summaryFor", { name: active.displayName })}</p>}
      <ul className="rows">
        {MS_FIELDS.map((k) => (
          <li key={k} className="row">
            <span className="row-meta">{msLabel(k, t)}</span>
            <span className="row-title">{shown(proposal, k, t) ?? t("receipt.common.notSpecified")}</span>
          </li>
        ))}
        <li className="row">
          <span className="row-meta">{t("receipt.ms.unitTarget")}</span>
          <span className="row-title">{t("receipt.ms.notGiven")}</span>
        </li>
      </ul>
    </>
  );

  const body = (
    <>
      {!saved && onStep(0) && (
        <>
          <div className="form">
            <div className="field">
              <label className="field-label" htmlFor="ms-metric">
                {t("receipt.field.msMetric")}
              </label>
              <input id="ms-metric" className="input" value={form.metric} onChange={(e) => change({ metric: e.target.value })} />
              {evidenceRow("metric")}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ms-freq">
                {t("receipt.field.frequency")}
              </label>
              <select id="ms-freq" className="select" value={form.frequency} onChange={(e) => change({ frequency: e.target.value as MsForm["frequency"] })}>
                <option value="">{t("receipt.common.notSpecified")}</option>
                <option value="daily">{t("receipt.freq.daily")}</option>
                <option value="twice_daily">{t("receipt.freq.twice")}</option>
                <option value="weekly">{t("receipt.freq.weekly")}</option>
              </select>
              {evidenceRow("frequency")}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ms-timing">
                {t("receipt.ms.timingLabel")}
              </label>
              <input id="ms-timing" className="input" placeholder={t("receipt.ms.timingPlaceholder")} value={form.timing} onChange={(e) => change({ timing: e.target.value })} />
              {evidenceRow("timing")}
            </div>
          </div>
          {hint && (
            <p className="hint" role="alert">
              {hint}
            </p>
          )}
        </>
      )}

      {proposal && onStep(RECEIPT_VERIFY_STEP) && (
        <div className={ready || saved ? "receipt-card visit-verified" : "receipt-card"}>
          <h3 className="section-heading">{t("receipt.common.careReceipt")}</h3>
          <p className="row-meta">
            {taskLead}
            <span className={ready || saved ? "state state-ready" : "state state-pending"}>
              {saved ? t("consultationFlow.ms.saved") : ready ? t("receipt.state.readyToSave") : t("receipt.state.needsConfirmation")}
            </span>
            {taskTail}
          </p>
          <MeaningExplainer>
            <p className="hint">{t("consultationFlow.meaning.confirmation")}</p>
          </MeaningExplainer>
          <dl className="receipt-fields">
            {MS_FIELDS.map((k) => {
              const v = shown(proposal, k, t);
              const e = proposal[k].evidence;
              return (
                <div key={k} className="receipt-field">
                  <dt>{msLabel(k, t)}</dt>
                  <dd>
                    {v ?? <span className="muted">{t("receipt.common.notSpecified")}</span>}
                    {e && (
                      <blockquote className="evidence" lang={lang}>
                        “{e.quote}”
                        <footer className="row-meta">
                          {t("receipt.common.revision", { rev: e.revision, speaker: speakerLabel(segs.get(e.segmentId)!) })}
                        </footer>
                      </blockquote>
                    )}
                  </dd>
                </div>
              );
            })}
            <div className="receipt-field">
              <dt>{t("receipt.ms.unitTarget")}</dt>
              <dd>
                <span className="muted">{t("receipt.ms.notGiven")}</span>
              </dd>
            </div>
          </dl>

          <fieldset className="field" disabled={saved}>
            <legend className="field-label">{t("receipt.method.legendConfirm")}</legend>
            <label className="choice">
              <input type="radio" name="ms-method" checked={method === "prescription_checked"} onChange={() => { setMethod("prescription_checked"); setResult(null); setSaveError(null); }} /> {t("receipt.method.prescriptionLong")}
            </label>
            <label className="choice">
              <input type="radio" name="ms-method" checked={method === "clinician_confirmed"} onChange={() => { setMethod("clinician_confirmed"); setResult(null); setSaveError(null); }} /> {t("receipt.method.clinician")}
            </label>
          </fieldset>
          <fieldset className="field" disabled={saved}>
            <legend className="field-label">{t("receipt.common.checkEachField")}</legend>
            {MS_FIELDS.map((k) => (
              <label key={k} className="choice">
                <input
                  type="checkbox"
                  checked={attested.has(k)}
                  onChange={(e) => {
                    const next = new Set(attested);
                    if (e.target.checked) next.add(k);
                    else next.delete(k);
                    setAttested(next);
                    setResult(null);
                    setSaveError(null);
                  }}
                />{" "}
                {t("receipt.common.labelValue", { label: msLabel(k, t), value: shown(proposal, k, t) ?? t("receipt.common.notSpecified") })}
              </label>
            ))}
          </fieldset>
        </div>
      )}

      <div className="visit-medicine-footer">
        {!saved && problems.length > 0 && (
          <ul className="problems" aria-live="polite">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {!saved && !verification && proposal && problems.length === 0 && onStep(RECEIPT_VERIFY_STEP) && (
          <p className="hint">{t("receipt.common.chooseHowConfirm")}</p>
        )}
        {result && (
          <p className="notice" role="status">
            {result}
          </p>
        )}
        {saveError !== null && <ErrorState error={saveError} />}
      </div>
    </>
  );

  return (
    <section className="section receipt" aria-labelledby="ms-heading" hidden={hidden}>
      <h3 id="ms-heading" className="section-heading">
        {t("receipt.ms.heading")}
      </h3>
      <p className="hint">{t("receipt.ms.hint")}</p>
      {reviewing ? (
        <StepFlow
          steps={steps}
          currentIndex={step}
          onBack={() => setStep(step - 1)}
          onNext={() => {
            if (step < confirmStep) setStep(step + 1);
            else void apply();
          }}
          nextLabel={step === confirmStep ? t("receipt.ms.addTask") : undefined}
          nextDisabled={receiptStepDisabled(step, confirmStep, {
            hasProposal: !!proposal,
            ready,
            busy,
            method,
            attestedCount: attested.size,
            requiredCount: MS_FIELDS.length,
            blockers: problems,
          })}
          confirmSummary={confirmSummary}
        >
          {body}
        </StepFlow>
      ) : (
        body
      )}
    </section>
  );
}
