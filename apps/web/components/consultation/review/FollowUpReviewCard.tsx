"use client";

import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { CalendarDays, Check, MessageSquareText, Pencil } from "lucide-react";
import { useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { prefillFollowUp } from "@/lib/consultation/extract";
import { ApplyRejected } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { fmtDateLong, localDateIn } from "@/lib/plan/dates";
import {
  buildFollowUp,
  explainFollowUp,
  followUpBlockers,
  type FollowUpProposal,
  FU_FIELDS,
  type FuField,
  type FuForm,
  fuLabel,
  resolvedDate,
} from "@/lib/plan/followup";
import { candidateRecord, type Method, rebaseEvidence } from "@/lib/plan/medication";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./AutofillReview.module.css";

type ItemStatus = "pending" | "verified" | "rejected" | "later";

type Props = {
  proposal: FollowUpProposal;
  transcript: TranscriptRevision;
  consultationAt: string;
  timezone: string;
  lang: string;
  profileId: string;
  status: ItemStatus;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onVerified: (id: string) => void;
  onDefer: (id: string, currentProposal: FollowUpProposal) => Promise<void>;
  onReject: (id: string) => Promise<void>;
};

export function FollowUpReviewCard({
  proposal,
  transcript,
  consultationAt,
  timezone,
  lang,
  profileId,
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

  const initial = prefillFollowUp(proposal, localDateIn(consultationAt, timezone));
  const [form, setForm] = useState<FuForm>(initial.form);
  const [evidence] = useState<Partial<Record<FuField, Evidence>>>(initial.evidence);
  const [checks, setChecks] = useState<{ revision: number; fields: Set<FuField> }>({ revision: 0, fields: new Set() });
  const [method, setMethod] = useState<Method | "">("");
  const [editingField, setEditingField] = useState<FuField | null>(null);
  const [openQuotes, setOpenQuotes] = useState<Set<FuField>>(() => new Set());
  const [confirmReject, setConfirmReject] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const attested = checks.revision === transcript.revision ? checks.fields : new Set<FuField>();
  const setAttested = (fields: Set<FuField>) => setChecks({ revision: transcript.revision, fields });

  const rebased = rebaseEvidence(evidence, transcript);
  const built = buildFollowUp(proposal.id, form, rebased);
  const verification = method
    ? { method, verifiedAt: new Date().toISOString(), attestedFields: [...attested] }
    : null;
  const currentBlockers = built.success
    ? followUpBlockers(transcript, built.data, verification, t)
    : [t("receipt.block.keepLimit")];
  const canApply = status !== "verified" && status !== "rejected" && !!plans && !!method && attested.size === FU_FIELDS.length && currentBlockers.length === 0 && !busy;

  const change = (patch: Partial<FuForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setAttested(new Set());
    setSaveError(null);
  };

  const toggleConfirm = (field: FuField) => {
    const next = new Set(attested);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    setAttested(next);
    setSaveError(null);
  };

  const toggleQuote = (field: FuField) => {
    setOpenQuotes((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const displayDate = resolvedDate(form);
  const title = displayDate ? `${t("autofillReview.followUp.title")} · ${fmtDateLong(displayDate)}` : t("autofillReview.followUp.title");

  if (status === "verified") {
    return (
      <article className={`${styles.card} ${styles.cardVerified}`} aria-label={title}>
        <div className={styles.cardHeader}>
          <div className="visit-icon-label">
            <CalendarDays size={18} strokeWidth={1.75} aria-hidden="true" />
            <h4 className={styles.cardTitle}>{title}</h4>
          </div>
          <span className="state state-ready">
            <Check size={14} strokeWidth={2} aria-hidden="true" /> {t("autofillReview.status.verified")}
          </span>
        </div>
        <p className="row-meta">{t("autofillReview.followUp.reminderNote")}</p>
      </article>
    );
  }

  if (status === "rejected") {
    return (
      <article className={styles.card} aria-label={title}>
        <div className={styles.cardHeader}>
          <h4 className={styles.cardTitle}>{title}</h4>
          <span className="state">{t("autofillReview.status.rejected")}</span>
        </div>
      </article>
    );
  }

  const handleApply = async () => {
    if (!canApply || !plans || !built.success || !verification) return;
    onBusy(true);
    setSaveError(null);
    try {
      const record = candidateRecord(transcript, built.data, 1, verification);
      await manager.commit(session, async (pid) => {
        if (pid !== profileId) throw new StaleSessionError("profile_switch");
        await plans.applyFollowUp({
          activeProfileId: pid,
          record,
          transcript: null,
          relative: null,
          consultationAt: null,
        });
      });
      if (!session.signal.aborted) onVerified(proposal.id);
    } catch (err) {
      if (session.signal.aborted) return;
      if (err instanceof ApplyRejected) setSaveError(explainFollowUp(err.message, t));
      else setSaveError(t("receipt.common.couldntSave"));
    } finally {
      if (!session.signal.aborted) onBusy(false);
    }
  };

  const displayValue = (field: FuField) => {
    if (field === "date") return displayDate ? fmtDateLong(displayDate) : t("receipt.common.notSpecified");
    if (field === "time") return form.time.trim() || t("receipt.common.notSpecified");
    return form.facility.trim() || t("receipt.common.notSpecified");
  };

  return (
    <article className={styles.card} aria-label={title}>
      <div className={styles.cardHeader}>
        <div className="visit-icon-label">
          <CalendarDays size={18} strokeWidth={1.75} aria-hidden="true" />
          <h4 className={styles.cardTitle}>{title}</h4>
        </div>
        <span className="state state-pending">
          {status === "later" ? t("autofillReview.status.later") : t("autofillReview.status.pending")}
        </span>
      </div>
      <p className="hint">{t("autofillReview.followUp.reminderNote")}</p>

      <ul className={styles.fieldList}>
        {FU_FIELDS.map((field) => {
          const isConfirmed = attested.has(field);
          const isEditing = editingField === field;
          const quoteOpen = openQuotes.has(field);
          const ev = rebased[field];
          const label = fuLabel(field, t);

          return (
            <li key={field} className={`${styles.fieldRow} ${isConfirmed ? styles.fieldRowConfirmed : ""}`}>
              <div className={styles.fieldMain}>
                <div className={styles.fieldInfo}>
                  <span className={styles.fieldLabel}>{label}</span>
                  <span className={styles.fieldValue} lang={field === "facility" ? lang : undefined}>
                    {displayValue(field)}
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
              {isEditing && (
                <div className={styles.inlineEdit}>
                  {field === "date" && (
                    <input
                      type="date"
                      className="input"
                      aria-label={label}
                      value={form.exactDate}
                      onChange={(e) => change({ mode: "exact", exactDate: e.target.value })}
                    />
                  )}
                  {field === "time" && (
                    <input
                      type="text"
                      className="input"
                      aria-label={label}
                      value={form.time}
                      placeholder={t("autofillReview.placeholder.time")}
                      maxLength={60}
                      onChange={(e) => change({ time: e.target.value })}
                    />
                  )}
                  {field === "facility" && (
                    <input
                      type="text"
                      className="input"
                      aria-label={label}
                      value={form.facility}
                      maxLength={120}
                      onChange={(e) => change({ facility: e.target.value })}
                    />
                  )}
                </div>
              )}
              {quoteOpen && (
                <div className={styles.quoteBox}>
                  {ev ? (
                    <q className="evidence-quote" lang={lang}>{ev.quote}</q>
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
        <legend className={styles.methodLegend}>{t("receipt.method.legendConfirm")}</legend>
        <div className="chip-row" role="radiogroup" aria-label={t("receipt.method.legendConfirm")}>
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
          {t("autofillReview.followUp.addReminder")}
        </button>
        {confirmReject ? (
          <>
            <button type="button" className="button button-danger" disabled={busy} onClick={() => void onReject(proposal.id)}>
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
            <button type="button" className="button button-ghost" disabled={busy} onClick={() => setConfirmReject(true)}>
              {t("receipt.visitReview.reject")}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
