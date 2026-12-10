"use client";

import { ChevronDown, Eye, PencilLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { DocumentEvidence } from "@/components/receipt/DocumentEvidence";
import type { Suggestion } from "@/lib/consultation/extract";
import type { OcrLine, StoredDocument } from "@/lib/db/documents";
import type { PlanRepository } from "@/lib/db/plans";
import { extractDocumentProposals } from "@/lib/documents/proposals";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { LocaleCode } from "@/lib/i18n/types";
import { fieldValue } from "@/lib/plan/format";
import { blockers, buildProposal, candidateRecord, evidenceFromSelection, fieldLabel, MED_FIELDS, type MedField, type MedForm } from "@/lib/plan/medication";
import type { Session, SessionManager } from "@/lib/session/session";
import styles from "./DocumentsOverhaul.module.css";

type Props = {
  doc: StoredDocument;
  imageUrl: string | null;
  session: Session;
  manager: SessionManager;
  plans: PlanRepository;
  locale: LocaleCode;
  timezone: string;
  activeBox?: OcrLine["box"] | null;
  onFocusBox?: (box: OcrLine["box"] | null, quote?: string) => void;
};
type Result = Awaited<ReturnType<typeof extractDocumentProposals>>;

const WEEKDAY_KEYS: Record<Exclude<MedForm["weekday"], "">, MessageKey> = {
  mon: "receipt.weekday.mon",
  tue: "receipt.weekday.tue",
  wed: "receipt.weekday.wed",
  thu: "receipt.weekday.thu",
  fri: "receipt.weekday.fri",
  sat: "receipt.weekday.sat",
  sun: "receipt.weekday.sun",
};

const sameBox = (a?: OcrLine["box"] | null, b?: OcrLine["box"] | null) =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export function DocumentProposals(props: Props) {
  const { doc, session, manager, locale, timezone } = props;
  const t = useT();
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [phase, setPhase] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  async function extract() {
    if (!consent || !session.profileId || running.current) return;
    running.current = true;
    setPhase(true);
    setFailed(false);
    setResult(null);
    const controller = new AbortController();
    task.current = controller;
    try {
      const next = await manager.guard(session, extractDocumentProposals(doc, {
        profileId: session.profileId,
        locale,
        timezone,
        signal: AbortSignal.any([session.signal, controller.signal]),
      }));
      if (!controller.signal.aborted) setResult(next);
    } catch {
      if (!controller.signal.aborted && manager.isCurrent(session)) setFailed(true);
    } finally {
      running.current = false;
      task.current = null;
      if (!controller.signal.aborted && manager.isCurrent(session)) setPhase(false);
    }
  }
  return (
    <section className="form" aria-label={t("docProposals.title")} style={{ minWidth: 0 }}>
      <h3>{t("docProposals.title")}</h3>
      <p>{t("docProposals.place")}</p>
      <label className="choice">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            if (!e.target.checked) {
              task.current?.abort();
              setPhase(false);
              setResult(null);
            }
          }}
        />
        {t("docProposals.consent")}
      </label>
      <button type="button" className="button" disabled={!consent || phase} onClick={() => void extract()}>
        {t(phase ? "docProposals.reading" : "docProposals.read")}
      </button>
      {failed && <p role="alert">{t("docProposals.failed")}</p>}
      {result && (
        <>
          {result.checked.dropped > 0 && (
            <p role="status">{t("docProposals.dropped", { count: result.checked.dropped })}</p>
          )}
          {result.checked.suggestions.length === 0 && <p>{t("docProposals.empty")}</p>}
          {result.checked.suggestions.map((suggestion) => (
            <Proposal
              key={suggestion.id}
              {...props}
              suggestion={suggestion}
              revision={result.revision}
              boxes={result.boxBySegmentId}
            />
          ))}
        </>
      )}
    </section>
  );
}

function Proposal({
  suggestion,
  revision,
  boxes,
  session,
  manager,
  plans,
  locale,
  activeBox,
  onFocusBox,
}: Props & { suggestion: Suggestion; revision: TranscriptRevision; boxes: Result["boxBySegmentId"] }) {
  const t = useT();
  const [form, setForm] = useState<MedForm>(suggestion.form);
  const [evidence, setEvidence] = useState<Partial<Record<MedField, Evidence>>>(suggestion.evidence);
  const [editedFields, setEditedFields] = useState<Set<MedField>>(() => new Set());
  const [source, setSource] = useState(false);
  const [attested, setAttested] = useState<Set<MedField>>(new Set());
  const [method, setMethod] = useState(false);
  const [status, setStatus] = useState<"saving" | "saved" | "failed" | null>(null);
  const running = useRef(false);

  const transcript: TranscriptRevision = {
    ...revision,
    segments: revision.segments.map((segment) => source
      ? { ...segment, speaker: "doctor", attributionSource: "user_labeled" }
      : segment),
  };

  const parsed = buildProposal(suggestion.id, form, evidence);
  const proposal = parsed.success ? parsed.data : null;
  const verification = method
    ? { method: "prescription_checked" as const, verifiedAt: new Date().toISOString(), attestedFields: [...attested] }
    : null;
  const problems = proposal ? blockers(transcript, proposal, verification, t) : [t("receipt.med.problemFallback")];
  const remainingAmbiguous = suggestion.ambiguous.filter((item) => !editedFields.has(item.field));
  const ready = !!proposal && source && method && attested.size === MED_FIELDS.length && problems.length === 0 && remainingAmbiguous.length === 0;
  const locked = status === "saved" || status === "saving";

  const change = (touched: MedField[], patch: Partial<MedForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setEditedFields((prev) => {
      const next = new Set(prev);
      for (const f of touched) next.add(f);
      return next;
    });
    setAttested(new Set());
    setStatus(null);
  };

  const linkLine = (field: MedField, segmentId: string) => {
    if (!segmentId) {
      setEvidence((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    } else {
      const seg = revision.segments.find((s) => s.id === segmentId);
      if (!seg) return;
      const ev = evidenceFromSelection(seg.text, 0, seg.text.length, seg.id, revision.revision);
      if (!ev) return;
      setEvidence((prev) => ({ ...prev, [field]: ev }));
    }
    setAttested(new Set());
    setStatus(null);
  };

  async function save() {
    if (!ready || !proposal || !verification || running.current) return;
    running.current = true;
    setStatus("saving");
    try {
      await manager.commit(session, (activeProfileId) => plans.applyMedication({
        activeProfileId,
        record: candidateRecord(transcript, proposal, 1, verification),
        transcript,
      }));
      if (manager.isCurrent(session)) setStatus("saved");
    } catch {
      if (manager.isCurrent(session)) setStatus("failed");
    } finally {
      running.current = false;
    }
  }

  const linePicker = (field: MedField, id: string) => (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {t("docProposals.linkLine")}
      </label>
      <select
        id={id}
        className="select"
        disabled={locked}
        value={evidence[field]?.segmentId ?? ""}
        onChange={(e) => linkLine(field, e.target.value)}
      >
        <option value="">{t("docProposals.noLine")}</option>
        {revision.segments.map((seg, idx) => (
          <option key={seg.id} value={seg.id}>
            {t("docProposals.lineOption", { n: idx + 1, text: seg.text.slice(0, 60) })}
          </option>
        ))}
      </select>
    </div>
  );

  const editOpenByDefault = remainingAmbiguous.length > 0 || !proposal || problems.length > 0;

  return (
    <article className="card" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <p>{t("docProposals.warning")}</p>
      <label className="choice">
        <input
          type="checkbox"
          checked={source}
          disabled={locked}
          onChange={(e) => {
            setSource(e.target.checked);
            setAttested(new Set());
            setMethod(false);
          }}
        />
        {t("docProposals.source")}
      </label>

      {!locked && (
        <details className="visit-disclosure visit-edit-fields" open={editOpenByDefault}>
          <summary className="visit-disclosure-summary">
            <span className="visit-icon-label"><PencilLine size={16} aria-hidden="true" /> {t("docProposals.editDetails")}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className={`visit-disclosure-body ${styles.proposalEditGrid}`}>
            <div className="field">
              <label className="field-label" htmlFor={`dp-name-${suggestion.id}`}>{t("receipt.med.nameLabel")}</label>
              <input
                id={`dp-name-${suggestion.id}`}
                className="input"
                value={form.name}
                onChange={(e) => change(["name"], { name: e.target.value })}
              />
              {form.name.trim() && !evidence.name && linePicker("name", `dp-name-line-${suggestion.id}`)}
            </div>
            <div className="field-pair">
              <div className="field">
                <span className="field-label">{t("receipt.field.strength")}</span>
                <div className="unit-input">
                  <input
                    aria-label={t("receipt.med.strengthAmount")}
                    className="input"
                    inputMode="decimal"
                    value={form.strengthValue}
                    onChange={(e) => change(["strength"], { strengthValue: e.target.value })}
                  />
                  <input
                    aria-label={t("receipt.med.strengthUnit")}
                    className="input"
                    value={form.strengthUnit}
                    onChange={(e) => change(["strength"], { strengthUnit: e.target.value })}
                  />
                </div>
                {form.strengthValue.trim() && !evidence.strength && linePicker("strength", `dp-str-line-${suggestion.id}`)}
              </div>
              <div className="field">
                <span className="field-label">{t("receipt.med.doseEach")}</span>
                <div className="unit-input">
                  <input
                    aria-label={t("receipt.med.doseAmount")}
                    className="input"
                    inputMode="decimal"
                    value={form.doseValue}
                    onChange={(e) => change(["dose"], { doseValue: e.target.value })}
                  />
                  <input
                    aria-label={t("receipt.med.doseUnit")}
                    className="input"
                    value={form.doseUnit}
                    onChange={(e) => change(["dose"], { doseUnit: e.target.value })}
                  />
                </div>
                {form.doseValue.trim() && !evidence.dose && linePicker("dose", `dp-dose-line-${suggestion.id}`)}
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`dp-freq-${suggestion.id}`}>{t("receipt.field.frequency")}</label>
              <select
                id={`dp-freq-${suggestion.id}`}
                className="select"
                value={form.frequency}
                onChange={(e) => change(["frequency"], { frequency: e.target.value as MedForm["frequency"] })}
              >
                <option value="">{t("receipt.common.notSaid")}</option>
                <option value="daily">{t("receipt.freq.daily")}</option>
                <option value="twice_daily">{t("receipt.freq.twice")}</option>
                <option value="weekly">{t("receipt.freq.weekly")}</option>
              </select>
              {form.frequency && !evidence.frequency && linePicker("frequency", `dp-freq-line-${suggestion.id}`)}
            </div>
            {form.frequency === "weekly" && (
              <div className="field">
                <label className="field-label" htmlFor={`dp-day-${suggestion.id}`}>{t("receipt.field.weekday")}</label>
                <select
                  id={`dp-day-${suggestion.id}`}
                  className="select"
                  value={form.weekday}
                  onChange={(e) => change(["weekday"], { weekday: e.target.value as MedForm["weekday"] })}
                >
                  <option value="">{t("receipt.common.notSaid")}</option>
                  {(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((d) => (
                    <option key={d} value={d}>{t(WEEKDAY_KEYS[d])}</option>
                  ))}
                </select>
                {form.weekday && !evidence.weekday && linePicker("weekday", `dp-day-line-${suggestion.id}`)}
              </div>
            )}
            <div className="field-pair">
              <div className="field">
                <label className="field-label" htmlFor={`dp-mealrel-${suggestion.id}`}>{t("receipt.med.mealTimingAria")}</label>
                <select
                  id={`dp-mealrel-${suggestion.id}`}
                  className="select"
                  value={form.mealRelation}
                  onChange={(e) => change(["mealTiming"], { mealRelation: e.target.value as MedForm["mealRelation"] })}
                >
                  <option value="">{t("receipt.common.notSaid")}</option>
                  <option value="before">{t("receipt.timing.before")}</option>
                  <option value="after">{t("receipt.timing.after")}</option>
                  <option value="with">{t("receipt.timing.with")}</option>
                </select>
              </div>
              {form.mealRelation && (
                <div className="field">
                  <label className="field-label" htmlFor={`dp-meal-${suggestion.id}`}>{t("receipt.med.mealAria")}</label>
                  <select
                    id={`dp-meal-${suggestion.id}`}
                    className="select"
                    value={form.meal}
                    onChange={(e) => change(["mealTiming"], { meal: e.target.value as MedForm["meal"] })}
                  >
                    <option value="">{t("receipt.common.notSaid")}</option>
                    <option value="breakfast">{t("receipt.meal.breakfast")}</option>
                    <option value="lunch">{t("receipt.meal.lunch")}</option>
                    <option value="dinner">{t("receipt.meal.dinner")}</option>
                    <option value="food">{t("receipt.meal.food")}</option>
                  </select>
                </div>
              )}
            </div>
            {form.mealRelation && form.meal && !evidence.mealTiming && linePicker("mealTiming", `dp-meal-line-${suggestion.id}`)}
            <div className="field-pair">
              <div className="field">
                <label className="field-label" htmlFor={`dp-times-${suggestion.id}`}>{t("receipt.med.clockTimes")}</label>
                <input
                  id={`dp-times-${suggestion.id}`}
                  className="input"
                  placeholder="08:00, 20:00"
                  value={form.times}
                  onChange={(e) => change(["explicitTimes"], { times: e.target.value })}
                />
                {form.times.trim() && !evidence.explicitTimes && linePicker("explicitTimes", `dp-times-line-${suggestion.id}`)}
              </div>
              <div className="field">
                <label className="field-label" htmlFor={`dp-start-${suggestion.id}`}>{t("receipt.med.startDate")}</label>
                <input
                  id={`dp-start-${suggestion.id}`}
                  type="date"
                  className="input"
                  value={form.startDate}
                  onChange={(e) => change(["startDate"], { startDate: e.target.value })}
                />
                {form.startDate && !evidence.startDate && linePicker("startDate", `dp-start-line-${suggestion.id}`)}
              </div>
            </div>
          </div>
        </details>
      )}

      {proposal && (
        <ul className="verify-list">
          {MED_FIELDS.map((field) => {
            const ev = proposal[field].evidence;
            const box = ev ? boxes.get(ev.segmentId) : undefined;
            const focused = box ? sameBox(activeBox, box) : false;
            return (
              <li key={field}>
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={attested.has(field)}
                    disabled={locked}
                    onChange={(e) => {
                      const next = new Set(attested);
                      if (e.target.checked) next.add(field);
                      else next.delete(field);
                      setAttested(next);
                    }}
                  />
                  <span>{fieldLabel(field, t)}: {fieldValue(proposal, field) ?? t("docProposals.notStated")}</span>
                </label>
                {ev && (
                  <>
                    <DocumentEvidence evidence={ev} imageUrl={null} locale={locale} />
                    {box && onFocusBox && (
                      <div className={styles.evidenceFocusRow}>
                        <button
                          type="button"
                          className="button button-glass button-small"
                          aria-pressed={focused}
                          onClick={() => onFocusBox(focused ? null : box, ev.quote)}
                        >
                          <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                          {t(focused ? "docProposals.showingOnPhoto" : "docProposals.showOnPhoto")}
                        </button>
                        <span className={styles.coordBadge}>
                          {Math.round(box.x * 100)}%, {Math.round(box.y * 100)}%
                        </span>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {remainingAmbiguous.map((item) => (
        <p key={item.field}>{t("docProposals.ambiguous", { field: fieldLabel(item.field, t), quote: item.quote })}</p>
      ))}
      <label className="choice">
        <input type="checkbox" checked={method} disabled={locked} onChange={(e) => setMethod(e.target.checked)} />
        {t("docProposals.method")}
      </label>
      {method && problems.length > 0 && (
        <ul className="problems">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
      )}
      <button type="button" className="button" disabled={!ready || locked} onClick={() => void save()}>
        {t("docProposals.add")}
      </button>
      {status === "saved" && <p role="status">{t("docProposals.saved")}</p>}
      {status === "failed" && <p role="alert">{t("docProposals.saveFailed")}</p>}
    </article>
  );
}
