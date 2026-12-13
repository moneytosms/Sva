"use client";

import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { Check, MessageSquareText, Pencil, Pill } from "lucide-react";
import { useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { ApplyRejected } from "@/lib/db/plans";
import { extractDurationHint, prefill } from "@/lib/consultation/extract";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fieldValue } from "@/lib/plan/format";
import {
  blockers,
  buildProposal,
  candidateRecord,
  explain,
  fieldLabel,
  type MedField,
  MED_FIELDS,
  type MedForm,
  type MedicationProposal,
  type Method,
  rebaseEvidence,
} from "@/lib/plan/medication";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./AutofillReview.module.css";

type ItemStatus = "pending" | "verified" | "rejected" | "later";

type Props = {
  proposal: MedicationProposal;
  transcript: TranscriptRevision;
  lang: string;
  profileId: string;
  profileName: string;
  status: ItemStatus;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onVerified: (id: string) => void;
  onDefer: (id: string, currentProposal: MedicationProposal) => Promise<void>;
  onReject: (id: string) => Promise<void>;
};

const WEEKDAY_KEYS: Record<Exclude<MedForm["weekday"], "">, MessageKey> = {
  mon: "receipt.weekday.mon",
  tue: "receipt.weekday.tue",
  wed: "receipt.weekday.wed",
  thu: "receipt.weekday.thu",
  fri: "receipt.weekday.fri",
  sat: "receipt.weekday.sat",
  sun: "receipt.weekday.sun",
};

export function MedicineReviewCard({
  proposal,
  transcript,
  lang,
  profileId,
  profileName,
  status,
  busy,
  onBusy,
  onVerified,
  onDefer,
  onReject,
}: Props) {
  const t = useT();
  const { plans, session: manager } = useProfiles();
  const session = useSession();

  const initial = prefill(proposal);
  const [form, setForm] = useState<MedForm>(initial.form);
  const [evidence] = useState<Partial<Record<MedField, Evidence>>>(initial.evidence);
  const [durationNote, setDurationNote] = useState<string>(() => extractDurationHint(proposal, transcript) ?? "");
  const [checks, setChecks] = useState<{ revision: number; fields: Set<MedField> }>({ revision: 0, fields: new Set() });
  const [method, setMethod] = useState<Method | "">("");
  const [editingField, setEditingField] = useState<MedField | "duration" | null>(null);
  const [openQuotes, setOpenQuotes] = useState<Set<MedField>>(() => new Set());
  const [confirmReject, setConfirmReject] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const attested = checks.revision === transcript.revision ? checks.fields : new Set<MedField>();
  const setAttested = (fields: Set<MedField>) => setChecks({ revision: transcript.revision, fields });

  const rebased = rebaseEvidence(evidence, transcript);
  const built = buildProposal(proposal.id, form, rebased);
  const verification = method
    ? { method, verifiedAt: new Date().toISOString(), attestedFields: [...attested] }
    : null;
  const currentBlockers = built.success
    ? blockers(transcript, built.data, verification, t)
    : [t("receipt.block.keepLimit")];
  const canApply = status !== "verified" && status !== "rejected" && !!plans && !!method && attested.size === MED_FIELDS.length && currentBlockers.length === 0 && !busy;

  const change = (patch: Partial<MedForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setAttested(new Set());
    setSaveError(null);
  };

  const toggleConfirm = (field: MedField) => {
    const next = new Set(attested);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    setAttested(next);
    setSaveError(null);
  };

  const toggleQuote = (field: MedField) => {
    setOpenQuotes((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const formatDisplayValue = (field: MedField): string => {
    if (built.success) {
      const val = fieldValue(built.data, field) ?? t("receipt.common.notSpecified");
      if (field === "startDate" && durationNote.trim()) {
        return val === t("receipt.common.notSpecified") ? durationNote.trim() : `${val} (${durationNote.trim()})`;
      }
      return val;
    }
    return t("receipt.common.notSpecified");
  };

  const ambiguousQuote = (field: MedField) => initial.ambiguous.find((a) => a.field === field)?.quote;

  const handleApply = async () => {
    if (!canApply || !plans || !built.success || !verification) return;
    onBusy(true);
    setSaveError(null);
    try {
      const record = candidateRecord(transcript, built.data, 1, verification);
      await manager.commit(session, async (pid) => {
        if (pid !== profileId) throw new StaleSessionError("profile_switch");
        await plans.applyMedication({ activeProfileId: pid, record, transcript: null });
      });
      if (!session.signal.aborted) onVerified(proposal.id);
    } catch (err) {
      if (session.signal.aborted) return;
      if (err instanceof ApplyRejected) setSaveError(explain(err.message, t));
      else setSaveError(t("receipt.common.couldntSave"));
    } finally {
      if (!session.signal.aborted) onBusy(false);
    }
  };

  const title = form.name.trim() || t("consultation.item.medicine");

  if (status === "verified") {
    return (
      <article className={`${styles.card} ${styles.cardVerified}`} aria-label={title}>
        <div className={styles.cardHeader}>
          <div className="visit-icon-label">
            <Pill size={18} strokeWidth={1.75} aria-hidden="true" />
            <h4 className={styles.cardTitle} lang={lang}>{title}</h4>
          </div>
          <span className="state state-ready">
            <Check size={14} strokeWidth={2} aria-hidden="true" /> {t("autofillReview.status.verified")}
          </span>
        </div>
        <p className="row-meta">
          {[form.strengthValue && `${form.strengthValue} ${form.strengthUnit}`, form.doseValue && `${form.doseValue} ${form.doseUnit}`, durationNote.trim()]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </article>
    );
  }

  if (status === "rejected") {
    return (
      <article className={styles.card} aria-label={title}>
        <div className={styles.cardHeader}>
          <h4 className={styles.cardTitle} lang={lang}>{title}</h4>
          <span className="state">{t("autofillReview.status.rejected")}</span>
        </div>
      </article>
    );
  }

  const labelFor = (field: MedField): string => {
    if (field === "mealTiming") return t("autofillReview.field.food");
    if (field === "frequency") return t("autofillReview.field.timing");
    if (field === "startDate" && durationNote.trim()) return `${t("autofillReview.field.duration")} / ${fieldLabel(field, t)}`;
    return fieldLabel(field, t);
  };

  const renderInlineEditor = (field: MedField) => {
    switch (field) {
      case "name":
        return (
          <input
            type="text"
            className="input"
            aria-label={t("receipt.med.nameLabel")}
            value={form.name}
            maxLength={120}
            onChange={(e) => change({ name: e.target.value })}
          />
        );
      case "strength":
        return (
          <div className={styles.inlineEdit}>
            <input
              type="text"
              className="input"
              aria-label={t("receipt.med.strengthAmount")}
              value={form.strengthValue}
              placeholder="500"
              onChange={(e) => change({ strengthValue: e.target.value })}
              style={{ maxWidth: 100 }}
            />
            <input
              type="text"
              className="input"
              aria-label={t("receipt.med.strengthUnit")}
              value={form.strengthUnit}
              placeholder={t("receipt.med.unitMg")}
              onChange={(e) => change({ strengthUnit: e.target.value })}
              style={{ maxWidth: 100 }}
            />
          </div>
        );
      case "dose":
        return (
          <div className={styles.inlineEdit}>
            <input
              type="text"
              className="input"
              aria-label={t("receipt.med.doseAmount")}
              value={form.doseValue}
              placeholder="1"
              onChange={(e) => change({ doseValue: e.target.value })}
              style={{ maxWidth: 100 }}
            />
            <input
              type="text"
              className="input"
              aria-label={t("receipt.med.doseUnit")}
              value={form.doseUnit}
              placeholder={t("receipt.med.unitTablet")}
              onChange={(e) => change({ doseUnit: e.target.value })}
              style={{ maxWidth: 120 }}
            />
          </div>
        );
      case "frequency":
        return (
          <div className="chip-row" role="radiogroup" aria-label={t("receipt.field.frequency")}>
            {(
              [
                ["", t("receipt.common.notSpecified")],
                ["daily", t("receipt.freq.daily")],
                ["twice_daily", t("receipt.freq.twice")],
                ["weekly", t("receipt.freq.weekly")],
              ] as [MedForm["frequency"], string][]
            ).map(([val, label]) => (
              <button
                key={val || "none"}
                type="button"
                role="radio"
                aria-checked={form.frequency === val}
                className="chip"
                onClick={() => change({ frequency: val })}
              >
                {label}
              </button>
            ))}
          </div>
        );
      case "weekday":
        return (
          <div className="chip-row" role="radiogroup" aria-label={t("receipt.field.weekday")}>
            {(["", "mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((val) => (
              <button
                key={val || "none"}
                type="button"
                role="radio"
                aria-checked={form.weekday === val}
                className="chip"
                onClick={() => change({ weekday: val })}
              >
                {val ? t(WEEKDAY_KEYS[val]) : t("receipt.common.notSpecified")}
              </button>
            ))}
          </div>
        );
      case "mealTiming":
        return (
          <div className={styles.inlineEdit}>
            <div className="chip-row" role="radiogroup" aria-label={t("receipt.med.mealTimingAria")}>
              {(
                [
                  ["", t("receipt.common.notSpecified")],
                  ["before", t("receipt.timing.before")],
                  ["after", t("receipt.timing.after")],
                  ["with", t("receipt.timing.with")],
                ] as [MedForm["mealRelation"], string][]
              ).map(([val, label]) => (
                <button
                  key={val || "none"}
                  type="button"
                  role="radio"
                  aria-checked={form.mealRelation === val}
                  className="chip"
                  onClick={() => change({ mealRelation: val })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="chip-row" role="radiogroup" aria-label={t("receipt.med.mealAria")}>
              {(
                [
                  ["", t("receipt.common.notSpecified")],
                  ["breakfast", t("receipt.meal.breakfast")],
                  ["lunch", t("receipt.meal.lunch")],
                  ["dinner", t("receipt.meal.dinner")],
                  ["food", t("receipt.meal.food")],
                ] as [MedForm["meal"], string][]
              ).map(([val, label]) => (
                <button
                  key={val || "none"}
                  type="button"
                  role="radio"
                  aria-checked={form.meal === val}
                  className="chip"
                  onClick={() => change({ meal: val })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        );
      case "explicitTimes":
        return (
          <input
            type="text"
            className="input"
            aria-label={t("receipt.med.clockTimes")}
            value={form.times}
            placeholder="09:00, 21:00"
            onChange={(e) => change({ times: e.target.value })}
          />
        );
      case "startDate":
        return (
          <div className={styles.inlineEdit}>
            <input
              type="date"
              className="input"
              aria-label={t("receipt.med.startDate")}
              value={form.startDate}
              onChange={(e) => change({ startDate: e.target.value })}
            />
            <input
              type="text"
              className="input"
              aria-label={t("autofillReview.field.duration")}
              value={durationNote}
              placeholder={t("autofillReview.placeholder.duration")}
              maxLength={60}
              onChange={(e) => setDurationNote(e.target.value)}
            />
          </div>
        );
    }
  };

  return (
    <article className={styles.card} aria-label={title}>
      <div className={styles.cardHeader}>
        <div className="visit-icon-label">
          <Pill size={18} strokeWidth={1.75} aria-hidden="true" />
          <h4 className={styles.cardTitle} lang={lang}>{title}</h4>
        </div>
        <span className="state state-pending">
          {status === "later" ? t("autofillReview.status.later") : t("autofillReview.status.pending")}
        </span>
      </div>

      <ul className={styles.fieldList}>
        {MED_FIELDS.map((field) => {
          const isConfirmed = attested.has(field);
          const isEditing = editingField === field;
          const quoteOpen = openQuotes.has(field);
          const ev = rebased[field];
          const ambig = ambiguousQuote(field);
          const label = labelFor(field);

          return (
            <li key={field} className={`${styles.fieldRow} ${isConfirmed ? styles.fieldRowConfirmed : ""}`}>
              <div className={styles.fieldMain}>
                <div className={styles.fieldInfo}>
                  <span className={styles.fieldLabel}>{label}</span>
                  <span className={styles.fieldValue} lang={field === "name" ? lang : undefined}>
                    {formatDisplayValue(field)}
                  </span>
                </div>
                <div className={styles.fieldControls}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-expanded={quoteOpen}
                    aria-label={t("autofillReview.quoteAria", { field: label })}
                    onClick={() => toggleQuote(field)}
                  >
                    <MessageSquareText size={15} strokeWidth={1.75} aria-hidden="true" />
                    {quoteOpen ? t("autofillReview.hideQuote") : t("autofillReview.seeQuote")}
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-expanded={isEditing}
                    aria-label={isEditing ? undefined : t("autofillReview.editAria", { field: label })}
                    onClick={() => setEditingField(isEditing ? null : field)}
                  >
                    <Pencil size={15} strokeWidth={1.75} aria-hidden="true" />
                    {isEditing ? t("autofillReview.doneEditing") : t("autofillReview.editField")}
                  </button>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isConfirmed}
                    aria-label={t("autofillReview.confirmAria", { field: label })}
                    className={`${styles.confirmBtn} ${isConfirmed ? styles.confirmBtnActive : ""}`}
                    onClick={() => toggleConfirm(field)}
                  >
                    <Check size={15} strokeWidth={2} aria-hidden="true" />
                    {isConfirmed ? t("autofillReview.confirmedField") : t("autofillReview.confirmField")}
                  </button>
                </div>
              </div>
              {isEditing && <div>{renderInlineEditor(field)}</div>}
              {quoteOpen && (
                <div className={styles.quoteBox}>
                  {ev ? (
                    <q className="evidence-quote" lang={lang}>{ev.quote}</q>
                  ) : ambig ? (
                    <q className="evidence-quote" lang={lang}>{ambig}</q>
                  ) : (
                    <span className="hint">{t("autofillReview.noQuote")}</span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <fieldset className={styles.methodGroup}>
        <legend className={styles.methodLegend}>{t("receipt.method.legendVerify")}</legend>
        <div className="chip-row" role="radiogroup" aria-label={t("receipt.method.legendVerify")}>
          {(
            [
              ["prescription_checked", t("receipt.method.prescriptionShort")],
              ["clinician_confirmed", t("receipt.method.clinician")],
            ] as [Method, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              role="radio"
              aria-checked={method === val}
              className="chip"
              onClick={() => {
                setMethod(val);
                setSaveError(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {currentBlockers.length > 0 && (
        <p className="hint" role="status">
          {currentBlockers[0]}
        </p>
      )}
      {saveError && (
        <p className="notice" role="alert">
          {saveError}
        </p>
      )}

      <div className="actions">
        <button type="button" className="button button-primary" disabled={!canApply} onClick={() => void handleApply()}>
          {t("receipt.med.addToPlan", { name: profileName })}
        </button>
        {confirmReject ? (
          <>
            <button
              type="button"
              className="button button-danger"
              disabled={busy}
              onClick={() => void onReject(proposal.id)}
            >
              {t("receipt.visitReview.rejectConfirm")}
            </button>
            <button type="button" className="button" disabled={busy} onClick={() => setConfirmReject(false)}>
              {t("receipt.visitReview.cancel")}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void onDefer(proposal.id, built.success ? built.data : proposal)}
            >
              {t("receipt.visitReview.later")}
            </button>
            <button
              type="button"
              className="button button-ghost"
              disabled={busy}
              onClick={() => setConfirmReject(true)}
            >
              {t("receipt.visitReview.reject")}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
