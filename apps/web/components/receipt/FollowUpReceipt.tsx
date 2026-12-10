"use client";

import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { ArrowRight, CalendarDays, FileText, Wand } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ExtractUnavailable, type FuChecked, type FuSuggestion, suggestFollowUps } from "@/lib/consultation/extract";
import { useT } from "@/lib/i18n/context";
import { ApplyRejected } from "@/lib/db/plans";
import { fmtDateLong, localDateIn } from "@/lib/plan/dates";
import {
  buildFollowUp,
  emptyFuForm,
  explainFollowUp,
  followUpBlockers,
  FU_FIELDS,
  FU_LABELS,
  type FuField,
  type FuForm,
  type FollowUpProposal,
  relativeOf,
  resolvedDate,
} from "@/lib/plan/followup";
import { candidateRecord, type Method, rebaseEvidence } from "@/lib/plan/medication";
import { StaleSessionError } from "@/lib/session/session";
import { useCapability } from "@/lib/status/useCapability";
import { speakerLabel } from "../consultation/labels";
import { useProfiles, useSession } from "../ProfileProvider";
import { Fill } from "./Fill";
import { selectionIn } from "./selection";

type Props = {
  transcript: TranscriptRevision;
  retained: boolean;
  consultationAt: string;
  lang: string;
  hidden?: boolean;
  overview: boolean;
  onReview: () => void;
  onShowTranscript: () => void;
  onPendingChange: (revision: number, pending: boolean) => void;
};

const UNIT_KEY = { days: "receipt.followUp.unit.days", weeks: "receipt.followUp.unit.weeks" } as const;

function shown(p: FollowUpProposal, k: FuField): string | null {
  if (k === "date") return p.date.value && fmtDateLong(p.date.value);
  return p[k].value;
}

export function FollowUpReceipt({ transcript, retained, consultationAt, lang, hidden = false, overview, onReview, onShowTranscript, onPendingChange }: Props) {
  const { active, plans, session: manager } = useProfiles();
  const session = useSession();
  const t = useT();
  const tz = active?.timezone ?? "Asia/Kolkata";
  const [id] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState<FuForm>(() => emptyFuForm(localDateIn(consultationAt, tz)));
  const [evidence, setEvidence] = useState<Partial<Record<FuField, Evidence>>>({});
  const [method, setMethod] = useState<Method | "">("");
  const [checks, setChecks] = useState<{ revision: number; fields: Set<FuField> }>({ revision: 0, fields: new Set() });
  // Field checks belong to one transcript revision; a new revision clears them.
  const attested = checks.revision === transcript.revision ? checks.fields : new Set<FuField>();
  const setAttested = (fields: Set<FuField>) => setChecks({ revision: transcript.revision, fields });
  const [hint, setHint] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Suggestions from the transcript (#72): values and evidence only, never a method or checks.
  const [extracted, setExtracted] = useState<{ revision: number; result: FuChecked } | null>(null);
  const found = extracted?.revision === transcript.revision ? extracted.result : null;
  const [suggesting, setSuggesting] = useState(false);
  const canSuggest = useCapability().extraction;
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [filled, setFilled] = useState<FuSuggestion | null>(null);
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const reviewedRevision = useRef<number | null>(null);
  const edits = useRef(0);
  const request = useRef<AbortController | null>(null);

  // Any change to values or evidence invalidates earlier field checks.
  const change = (patch: Partial<FuForm>) => {
    edits.current++;
    setForm((f) => ({ ...f, ...patch }));
    setAttested(new Set());
    setResult(null);
  };
  const link = (k: FuField) => {
    const e = selectionIn(transcript);
    if (!e) return setHint(t("receipt.followUp.selectInParagraph"));
    edits.current++;
    setHint(null);
    setEvidence((ev) => ({ ...ev, [k]: e }));
    setAttested(new Set());
    setResult(null);
  };
  const unlink = (k: FuField) => {
    edits.current++;
    setEvidence((ev) => Object.fromEntries(Object.entries(ev).filter(([f]) => f !== k)));
    setAttested(new Set());
  };

  const fill = (sug: FuSuggestion | null) => {
    setForm(sug?.form ?? emptyFuForm(localDateIn(consultationAt, tz)));
    setEvidence(sug?.evidence ?? {});
    setMethod("");
    setAttested(new Set());
    setResult(null);
    setFilled(sug);
  };
  const suggest = async (automatic: boolean) => {
    if (automatic && (savedDate || edits.current || reviewedRevision.current === transcript.revision
      || (request.current && !request.current.signal.aborted))) return;
    const startedAtEdit = edits.current;
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    const signal = AbortSignal.any([session.signal, controller.signal]);
    setSuggesting(true);
    setSuggestError(null);
    try {
      const r = await manager.guard(session, suggestFollowUps(transcript, {
        sessionId: crypto.randomUUID(), consultationAt, timezone: tz, signal,
      }));
      if (signal.aborted) return;
      reviewedRevision.current = transcript.revision;
      setExtracted({ revision: transcript.revision, result: r });
      if (edits.current !== startedAtEdit) return;
      if (r.suggestions[0] || filled) fill(r.suggestions[0] ?? null);
    } catch (e) {
      if (signal.aborted || !manager.isCurrent(session)) return;
      setExtracted(null);
      setSuggestError(e instanceof ExtractUnavailable ? e.message : t("receipt.common.suggestUnavailable"));
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (manager.isCurrent(session)) setSuggesting(false);
      }
    }
  };
  const prefill = useEffectEvent(() => { void suggest(true); });

  useEffect(() => {
    if (!canSuggest || hidden) return;
    const start = setTimeout(() => prefill(), 0);
    return () => clearTimeout(start);
  }, [canSuggest, hidden, transcript.revision, session]);
  useEffect(() => () => request.current?.abort(), [transcript.revision, session]);

  const linked = rebaseEvidence(evidence, transcript);
  const parsed = buildFollowUp(id, form, linked);
  const proposal = parsed.success ? parsed.data : null;
  const verification = method && attested.size === FU_FIELDS.length ? { method, verifiedAt: new Date().toISOString(), attestedFields: [...attested] } : null;
  const problems = proposal ? followUpBlockers(transcript, proposal, verification, t) : [t("receipt.followUp.checkTime")];
  const ready = !!proposal && !!verification && problems.length === 0;
  const segs = new Map(transcript.segments.map((s) => [s.id, s]));
  const rel = relativeOf(form);
  const pending = !!found?.suggestions.length && !savedDate;
  useEffect(() => onPendingChange(transcript.revision, pending), [onPendingChange, transcript.revision, pending]);

  const apply = async () => {
    if (!proposal || !verification || !plans || !active) return;
    setBusy(true);
    try {
      const r = await manager.commit(session, (pid) =>
        plans.applyFollowUp({
          activeProfileId: pid,
          record: candidateRecord(transcript, proposal, 1, verification),
          transcript: retained ? null : transcript,
          relative: rel ? { ...rel, consultationDate: form.consultationDate } : null,
          consultationAt: retained ? null : consultationAt,
        }),
      );
      setSavedDate(r.followUp.localDate);
      setResult(
        r.created
          ? t("receipt.followUp.saved", { name: active.displayName, date: fmtDateLong(r.followUp.localDate) })
          : t("receipt.followUp.alreadySaved"),
      );
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setResult(e instanceof ApplyRejected ? explainFollowUp(e.reason, t) : t("receipt.common.couldntSaveAdded"));
    } finally {
      setBusy(false);
    }
  };

  const evidenceRow = (k: FuField) => {
    const e = linked[k];
    return (
      <div className="evidence-row">
        <button type="button" className="button" onClick={() => link(k)} aria-label={t("receipt.followUp.useWordsFor", { field: t(FU_LABELS[k]) })}>
          {t("receipt.common.useSelectedWords")}
        </button>
        {e && (
          <>
            <q className="evidence-quote" lang={lang}>
              {e.quote}
            </q>
            <button type="button" className="link-button" onClick={() => unlink(k)} aria-label={t("receipt.followUp.removeWordsFor", { field: t(FU_LABELS[k]) })}>
              {t("receipt.common.remove")}
            </button>
          </>
        )}
      </div>
    );
  };

  if (overview) {
    if (hidden || (!savedDate && !found?.suggestions.length)) return null;
    const date = savedDate ?? resolvedDate(form);
    return (
      <section className="visit-medicine-summary" aria-labelledby="fu-summary-heading">
        <h3 id="fu-summary-heading" className="visit-label">{t("receipt.followUp.heading")}</h3>
        <div className="visit-medicine-row">
          <div className="visit-medicine-copy">
            <span className="visit-medicine-icon"><CalendarDays size={19} aria-hidden="true" /></span>
            <div>
              <p className="row-title">{date ? fmtDateLong(date) : t("receipt.followUp.dateNeeded")}</p>
              <p className="row-meta">{savedDate ? t("receipt.status.savedInVisits") : t("receipt.followUp.checkDate")}</p>
            </div>
          </div>
          {savedDate ? <Link className="button" href="/appointments">{t("receipt.common.openVisits")}</Link> : (
            <button id="visit-follow-up-review" type="button" className="link-button visit-secondary-action" onClick={onReview}>
              {t("receipt.followUp.review")} <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="section receipt" aria-labelledby="fu-heading" hidden={hidden}>
      <h3 id="fu-heading" className="section-heading">
        {t("receipt.followUp.addHeading")}
      </h3>
      <p className="hint">
        {t("receipt.followUp.hint")}
      </p>
      <div className="actions">
        <button type="button" className="button button-glass" disabled={suggesting || !canSuggest} onClick={() => void suggest(false)}>
          <Wand size={16} strokeWidth={1.75} aria-hidden="true" />
          {suggesting ? t("receipt.common.readingTranscript") : t("receipt.common.suggestFromTranscript")}
        </button>
        <button type="button" className="button button-ghost" onClick={onShowTranscript}>
          <FileText size={16} aria-hidden="true" /> {t("receipt.common.openTranscript")}
        </button>
      </div>
      {suggestError && (
        <p className="notice" role="alert">
          {suggestError} {t("receipt.common.selectYourself")}
        </p>
      )}
      {found && (
        <div role="status">
          {found.dropped > 0 && (
            <p className="notice">
              {t("receipt.common.droppedSuggestions", { count: found.dropped })}
            </p>
          )}
          {found.suggestions.length === 0 ? (
            <p className="hint">{t("receipt.followUp.noneFound")}</p>
          ) : (
            <p className="notice">
              {t("receipt.followUp.suggested", { date: fmtDateLong(filled?.form.consultationDate ?? form.consultationDate) })}
            </p>
          )}
          {found.skipped.length > 0 && (
            <p className="notice">
              {t("receipt.common.skippedParagraphs", { count: found.skipped.length, ids: found.skipped.join(", ") })}
            </p>
          )}
          {filled && filled.ambiguous.length > 0 && (
            <ul className="problems">
              {filled.ambiguous.map((a) => (
                <li key={a.field}>
                  <Fill text={t("receipt.followUp.ambiguous", { field: t(FU_LABELS[a.field]) })} token="{quote}">
                    <q lang={lang}>{a.quote}</q>
                  </Fill>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="form">
        <fieldset className="field">
          <legend className="field-label">{t("receipt.followUp.howGiven")}</legend>
          <label className="choice">
            <input type="radio" name="fu-mode" checked={form.mode === "relative"} onChange={() => change({ mode: "relative" })} /> {t("receipt.followUp.modeInterval")}
          </label>
          <label className="choice">
            <input type="radio" name="fu-mode" checked={form.mode === "exact"} onChange={() => change({ mode: "exact" })} /> {t("receipt.followUp.modeExact")}
          </label>
        </fieldset>
        {form.mode === "relative" ? (
          <>
            <div className="field">
              <span className="field-label">{t("receipt.followUp.interval")}</span>
              <div className="inline">
                <input aria-label={t("receipt.followUp.intervalAmount")} className="input input-num" inputMode="numeric" value={form.amount} onChange={(e) => change({ amount: e.target.value })} />
                <select aria-label={t("receipt.followUp.intervalUnit")} className="select" value={form.unit} onChange={(e) => change({ unit: e.target.value as FuForm["unit"] })}>
                  <option value="days">{t("receipt.followUp.unit.days")}</option>
                  <option value="weeks">{t("receipt.followUp.unit.weeks")}</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="fu-consult">
                {t("receipt.followUp.consultDate")}
              </label>
              <input id="fu-consult" type="date" className="input" value={form.consultationDate} onChange={(e) => change({ consultationDate: e.target.value })} />
              <p className="hint">{t("receipt.followUp.intervalHint", { tz })}</p>
            </div>
          </>
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="fu-date">
              {t("receipt.followUp.dateLabel")}
            </label>
            <input id="fu-date" type="date" className="input" value={form.exactDate} onChange={(e) => change({ exactDate: e.target.value })} />
          </div>
        )}
        {proposal?.date.value && form.mode === "relative" && rel && (
          <p className="notice" aria-live="polite">
            <Fill text={t("receipt.followUp.relativeResult", { amount: rel.amount, unit: t(UNIT_KEY[rel.unit]), from: fmtDateLong(form.consultationDate) })} token="{to}">
              <strong>{fmtDateLong(proposal.date.value)}</strong>
            </Fill>
          </p>
        )}
        {evidenceRow("date")}
        <div className="field">
          <label className="field-label" htmlFor="fu-time">
            {t("receipt.followUp.field.time")}
          </label>
          <input id="fu-time" type="time" className="input" value={form.time} onChange={(e) => change({ time: e.target.value })} />
          {evidenceRow("time")}
        </div>
        <div className="field">
          <label className="field-label" htmlFor="fu-place">
            {t("receipt.followUp.field.facility")}
          </label>
          <input id="fu-place" className="input" value={form.facility} onChange={(e) => change({ facility: e.target.value })} />
          {evidenceRow("facility")}
        </div>
      </div>
      {hint && (
        <p className="hint" role="alert">
          {hint}
        </p>
      )}

      {proposal && (
        <div className={ready ? "receipt-card visit-verified" : "receipt-card"}>
          <h3 className="section-heading">{t("receipt.common.careReceipt")}</h3>
          <p className="row-meta">
            {t("receipt.followUp.reminderLabel")} · <span className={ready ? "state state-ready" : "state state-pending"}>
              {ready ? savedDate ? t("receipt.status.savedInVisits") : t("receipt.status.verifiedReady") : t("receipt.status.needsConfirmation")}
            </span>
          </p>
          <dl className="receipt-fields">
            {FU_FIELDS.map((k) => {
              const v = shown(proposal, k);
              const e = proposal[k].evidence;
              return (
                <div key={k} className="receipt-field">
                  <dt>{t(FU_LABELS[k])}</dt>
                  <dd>
                    {v ?? <span className="muted">{t("receipt.common.notSpecified")}</span>}
                    {k === "date" && v && !proposal.time.value && <span className="muted"> {t("receipt.followUp.dateOnly")}</span>}
                    {e && (
                      <blockquote className="evidence" lang={lang}>
                        “{e.quote}”
                        <footer className="row-meta">
                          {t("receipt.common.revision", { revision: e.revision, speaker: speakerLabel(segs.get(e.segmentId)!) })}
                          {segs.get(e.segmentId)?.speaker === "unknown" && <span className="visit-attribution">{t("receipt.common.confirmSpeaker")}</span>}
                        </footer>
                      </blockquote>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>

          <fieldset className="field">
            <legend className="field-label">{t("receipt.followUp.howConfirmed")}</legend>
            <label className="choice">
              <input type="radio" name="fu-method" checked={method === "prescription_checked"} onChange={() => { setMethod("prescription_checked"); setResult(null); }} /> {t("receipt.common.checkedNotePrescription")}
            </label>
            <label className="choice">
              <input type="radio" name="fu-method" checked={method === "clinician_confirmed"} onChange={() => { setMethod("clinician_confirmed"); setResult(null); }} /> {t("receipt.common.clinicianConfirmed")}
            </label>
          </fieldset>
          <fieldset className="field visit-follow-up-checks">
            <legend className="field-label">{t("receipt.common.checkEachField")}</legend>
            {FU_FIELDS.map((k) => (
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
                  }}
                />{" "}
                {t("receipt.common.fieldValue", { field: t(FU_LABELS[k]), value: shown(proposal, k) ?? t("receipt.common.notSpecified") })}
              </label>
            ))}
          </fieldset>
        </div>
      )}

      {problems.length > 0 && (
        <ul className="problems" aria-live="polite">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {!verification && proposal && problems.length === 0 && <p className="hint">{t("receipt.common.chooseAndCheck")}</p>}
      <div className="actions">
        <button type="button" className="button button-primary" disabled={!ready || busy || !!savedDate} onClick={() => void apply()}>
          {t("receipt.followUp.save")}
        </button>
      </div>
      {result && (
        <p className="notice" role="status">
          {result} {savedDate && <Link href="/appointments">{t("receipt.common.openVisits")}</Link>}
        </p>
      )}
    </section>
  );
}
