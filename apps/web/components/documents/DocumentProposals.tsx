"use client";

import { useEffect, useRef, useState } from "react";
import type { TranscriptRevision } from "@sva/contracts";
import { DocumentEvidence } from "@/components/receipt/DocumentEvidence";
import type { Suggestion } from "@/lib/consultation/extract";
import type { StoredDocument } from "@/lib/db/documents";
import type { PlanRepository } from "@/lib/db/plans";
import { extractDocumentProposals } from "@/lib/documents/proposals";
import { useT } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";
import { fieldValue } from "@/lib/plan/format";
import { blockers, buildProposal, candidateRecord, fieldLabel, MED_FIELDS, type MedField } from "@/lib/plan/medication";
import type { Session, SessionManager } from "@/lib/session/session";
type Props = {
  doc: StoredDocument;
  imageUrl: string | null;
  session: Session;
  manager: SessionManager;
  plans: PlanRepository;
  locale: LocaleCode;
  timezone: string;
};
type Result = Awaited<ReturnType<typeof extractDocumentProposals>>;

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

function Proposal({ suggestion, revision, boxes, imageUrl, session, manager, plans, locale }: Props & { suggestion: Suggestion; revision: TranscriptRevision; boxes: Result["boxBySegmentId"] }) {
  const t = useT();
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
  const parsed = buildProposal(suggestion.id, suggestion.form, suggestion.evidence);
  if (!parsed.success) return <p role="alert">{t("docProposals.failed")}</p>;
  const proposal = parsed.data;
  const verification = method
    ? { method: "prescription_checked" as const, verifiedAt: new Date().toISOString(), attestedFields: [...attested] }
    : null;
  const problems = blockers(transcript, proposal, verification, t);
  const ready = source && method && attested.size === MED_FIELDS.length && problems.length === 0 && suggestion.ambiguous.length === 0;
  async function save() {
    if (!ready || !verification || running.current) return;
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
  return (
    <article className="card" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <p>{t("docProposals.warning")}</p>
      <label className="choice">
        <input
          type="checkbox"
          checked={source}
          disabled={status === "saved" || status === "saving"}
          onChange={(e) => {
            setSource(e.target.checked);
            setAttested(new Set());
            setMethod(false);
          }}
        />
        {t("docProposals.source")}
      </label>
      <ul className="verify-list">
        {MED_FIELDS.map((field) => {
          const evidence = proposal[field].evidence;
          return (
            <li key={field}>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={attested.has(field)}
                  disabled={status === "saved" || status === "saving"}
                  onChange={(e) => {
                    const next = new Set(attested);
                    if (e.target.checked) next.add(field);
                    else next.delete(field);
                    setAttested(next);
                  }}
                />
                <span>{fieldLabel(field, t)}: {fieldValue(proposal, field) ?? t("docProposals.notStated")}</span>
              </label>
              {evidence && (
                <DocumentEvidence evidence={evidence} box={boxes.get(evidence.segmentId)} imageUrl={imageUrl} locale={locale} />
              )}
            </li>
          );
        })}
      </ul>
      {suggestion.ambiguous.map((item) => (
        <p key={item.field}>{t("docProposals.ambiguous", { field: fieldLabel(item.field, t), quote: item.quote })}</p>
      ))}
      <label className="choice">
        <input type="checkbox" checked={method} disabled={status === "saved" || status === "saving"} onChange={(e) => setMethod(e.target.checked)} />
        {t("docProposals.method")}
      </label>
      {method && problems.length > 0 && (
        <ul className="problems">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
      )}
      <button type="button" className="button" disabled={!ready || status === "saving" || status === "saved"} onClick={() => void save()}>
        {t("docProposals.add")}
      </button>
      {status === "saved" && <p role="status">{t("docProposals.saved")}</p>}
      {status === "failed" && <p role="alert">{t("docProposals.saveFailed")}</p>}
    </article>
  );
}
