"use client";

import type { Proposal, TranscriptRevision } from "@sva/contracts";
import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useObjectUrl } from "@/components/documents/labels";
import { DocumentEvidence } from "@/components/receipt/DocumentEvidence";
import { prefill, type Suggestion } from "@/lib/consultation/extract";
import { compareSources, type MedicineComparison, type Resolution, resolutionStillValid, type Side } from "@/lib/consultation/reconcile";
import type { OcrLine, StoredDocument } from "@/lib/db/documents";
import { extractDocumentProposals } from "@/lib/documents/proposals";
import { useT } from "@/lib/i18n/context";
import { formatDate, type TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import { fmtDay, fmtFreq, fmtMeal } from "@/lib/plan/format";
import { fieldLabel, type MedField, type MedForm } from "@/lib/plan/medication";
import { currentMode } from "@/lib/processing/mode";
import type { Session, SessionManager } from "@/lib/session/session";

export type Choice = Side | "later";

// Everything the comparison of one visit revision with one saved prescription
// produced. Resolutions are only remembered choices: nothing here is written to
// the database, and they reach the receipt only as prefill when an item opens.
export type CompareState = {
  documentId: string;
  documentVersion: string;
  visitRevision: number;
  comparison: MedicineComparison[];
  visit: ReadonlyMap<string, Suggestion>;
  document: ReadonlyMap<string, Suggestion>;
  boxes: ReadonlyMap<string, OcrLine["box"]>;
  dropped: number;
  resolutions: Resolution[];
  later: ReadonlySet<string>;
};

export type ConflictRow = {
  id: string;
  key: string;
  field: MedField;
  visit: string | null;
  document: string | null;
};

export type Prefilled = {
  suggestion: Suggestion;
  fromPrescription: MedField[];
  changed: boolean;
  next: CompareState | null;
};

// The receipt form keys each compared field fills. Only these keys change when
// the prescription value is chosen for that field.
const FORM_KEYS: Record<MedField, (keyof MedForm)[]> = {
  name: ["name"],
  strength: ["strengthValue", "strengthUnit"],
  dose: ["doseValue", "doseUnit"],
  frequency: ["frequency"],
  weekday: ["weekday"],
  mealTiming: ["mealRelation", "meal"],
  explicitTimes: ["times"],
  startDate: ["startDate"],
};

export const versionOf = (doc: Pick<StoredDocument, "updatedAt" | "createdAt"> | null): string | null =>
  doc ? (doc.updatedAt ?? doc.createdAt ?? null) : null;

const rowId = (key: string, field: MedField) => JSON.stringify([key, field]);

export function visitSuggestions(proposals: ReadonlyMap<string, Proposal>): Suggestion[] {
  return [...proposals.values()].flatMap((p) => (p.kind === "medication" ? [prefill(p)] : []));
}

const paired = (m: MedicineComparison) => m.visitId !== null && m.documentId !== null;

/** Rows a person chooses between: only fields that differ or are unclear on a medicine both sources name. */
export function conflictRows(state: Pick<CompareState, "comparison">): ConflictRow[] {
  return state.comparison.filter((m) => m.outcome === "conflict" && paired(m)).flatMap((m) =>
    m.fields.filter((f) => f.outcome === "differ" || f.outcome === "unclear")
      .map((f) => ({ id: rowId(m.key, f.field), key: m.key, field: f.field, visit: f.visit, document: f.document })));
}

export function choiceFor(state: CompareState, row: Pick<ConflictRow, "key" | "field">): Choice | null {
  const r = state.resolutions.find((x) => x.key === row.key && x.field === row.field);
  if (r) return r.chosen;
  return state.later.has(rowId(row.key, row.field)) ? "later" : null;
}

/** Record one explicit choice. A side without a value cannot be chosen. */
export function choose(state: CompareState, row: ConflictRow, choice: Choice): CompareState {
  const id = rowId(row.key, row.field);
  const resolutions = state.resolutions.filter((r) => !(r.key === row.key && r.field === row.field));
  const later = new Set(state.later);
  later.delete(id);
  if (choice === "later") {
    later.add(id);
    return { ...state, resolutions, later };
  }
  const value = choice === "visit" ? row.visit : row.document;
  if (value === null) return state;
  resolutions.push({ key: row.key, field: row.field, chosen: choice, value, visitRevision: state.visitRevision, documentVersion: state.documentVersion });
  return { ...state, resolutions, later };
}

const medicineOf = (state: Pick<CompareState, "comparison">, key: string) => state.comparison.find((m) => m.key === key);

/** Resolutions that belong to the receipt of one visit suggestion. */
export function resolutionsFor(state: CompareState | null, visitId: string): Resolution[] {
  if (!state) return [];
  return state.resolutions.filter((r) => medicineOf(state, r.key)?.visitId === visitId);
}

/**
 * Prefill values only. Choosing the prescription copies exactly that field's form
 * values and removes the visit's words for it, because those words no longer
 * support the value; the receipt then asks for words, a method and every check.
 */
export function applyResolutions(visit: Suggestion, state: CompareState, resolutions: readonly Resolution[]): { suggestion: Suggestion; fromPrescription: MedField[] } {
  const form: MedForm = { ...visit.form };
  const evidence = { ...visit.evidence };
  let ambiguous = visit.ambiguous;
  const fromPrescription: MedField[] = [];
  for (const r of resolutions) {
    if (r.chosen !== "document") continue;
    const med = medicineOf(state, r.key);
    const doc = med?.documentId ? state.document.get(med.documentId) : undefined;
    if (!doc) continue;
    for (const k of FORM_KEYS[r.field]) Object.assign(form, { [k]: doc.form[k] });
    delete evidence[r.field];
    ambiguous = ambiguous.filter((a) => a.field !== r.field);
    fromPrescription.push(r.field);
  }
  return { suggestion: { id: visit.id, form, evidence, ambiguous }, fromPrescription };
}

/**
 * Called when a receipt is about to open. Every resolution for this item is
 * re-checked against the current visit revision and document version. If any no
 * longer holds, all of this item's resolutions are dropped and nothing is
 * prefilled from the prescription; a changed or deleted document drops the
 * whole comparison so it has to be run again.
 */
export function prefillOnOpen(state: CompareState, visit: Suggestion, now: { visitRevision: number; documentVersion: string | null }): Prefilled {
  const mine = resolutionsFor(state, visit.id);
  if (!mine.length) return { suggestion: visit, fromPrescription: [], changed: false, next: state };
  const valid = mine.every((r) => resolutionStillValid(r, { ...now, current: state.comparison }));
  if (valid) return { ...applyResolutions(visit, state, mine), changed: false, next: state };
  const stale = now.visitRevision !== state.visitRevision || now.documentVersion !== state.documentVersion;
  return {
    suggestion: visit,
    fromPrescription: [],
    changed: true,
    next: stale ? null : { ...state, resolutions: state.resolutions.filter((r) => !mine.includes(r)) },
  };
}

export async function runComparison(input: {
  doc: StoredDocument;
  visit: Suggestion[];
  visitRevision: number;
  profileId: string;
  locale: LocaleCode;
  timezone: string;
  manager: SessionManager;
  session: Session;
  signal?: AbortSignal;
}): Promise<CompareState> {
  const documentVersion = versionOf(input.doc);
  if (!documentVersion) throw new Error("document has no version");
  const signal = input.signal ? AbortSignal.any([input.session.signal, input.signal]) : input.session.signal;
  // Guarded: a profile switch while the prescription is read drops the result.
  const result = await input.manager.guard(input.session, extractDocumentProposals(input.doc, {
    profileId: input.profileId, locale: input.locale, timezone: input.timezone, signal,
  }));
  const documentSuggestions = result.checked.suggestions;
  return {
    documentId: input.doc.id,
    documentVersion,
    visitRevision: input.visitRevision,
    comparison: compareSources(input.visit, documentSuggestions),
    visit: new Map(input.visit.map((s) => [s.id, s])),
    document: new Map(documentSuggestions.map((s) => [s.id, s])),
    boxes: result.boxBySegmentId,
    dropped: result.checked.dropped,
    resolutions: [],
    later: new Set(),
  };
}

function shown(s: Suggestion | undefined, field: MedField, t: TFunction): string | null {
  if (!s || s.ambiguous.some((a) => a.field === field)) return null;
  const f = s.form;
  const qty = (v: string, u: string) => (v.trim() ? [v.trim(), u.trim()].filter(Boolean).join(" ") : null);
  switch (field) {
    case "name": return f.name.trim() || null;
    case "strength": return qty(f.strengthValue, f.strengthUnit);
    case "dose": return qty(f.doseValue, f.doseUnit);
    case "frequency": return f.frequency ? fmtFreq(f.frequency, t) : null;
    case "weekday": return f.weekday ? fmtDay(f.weekday, t) : null;
    case "mealTiming": return f.mealRelation && f.meal ? fmtMeal({ relation: f.mealRelation, meal: f.meal }, t) : null;
    case "explicitTimes": return f.times.trim() || null;
    case "startDate": return f.startDate.trim() || null;
  }
}

// OCR text carries no locale tag of its own; same detection as DocumentEvidence.
const scriptLang = (text: string, fallback: string) =>
  /\p{Script=Malayalam}/u.test(text) ? "ml" : /\p{Script=Devanagari}/u.test(text) ? "hi" : fallback;

const sideStyle = { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))" } as const;

/** The comparison result: pure rendering of state, so it can be checked without a browser. */
export function ComparisonView({ state, lang, locale, imageUrl, t, onChoose }: {
  state: CompareState;
  lang: string;
  locale: string;
  imageUrl: string | null;
  t: TFunction;
  onChoose: (row: ConflictRow, choice: Choice) => void;
}) {
  const rows = conflictRows(state);
  return (
    <div>
      <p className="hint">{t("receipt.compare.intro")}</p>
      {state.dropped > 0 && <p role="status">{t("receipt.compare.dropped", { count: state.dropped })}</p>}
      {rows.length === 0 && <p>{t("receipt.compare.noDifferences")}</p>}
      {state.comparison.map((m) => {
        const visit = m.visitId ? state.visit.get(m.visitId) : undefined;
        const doc = m.documentId ? state.document.get(m.documentId) : undefined;
        const name = shown(visit, "name", t) ?? shown(doc, "name", t) ?? m.key;
        const mine = rows.filter((r) => r.key === m.key);
        return (
          <section key={`${m.key}:${m.visitId ?? ""}:${m.documentId ?? ""}`} style={{ marginBlock: 12 }}>
            <h5 className="row-title" lang={lang}>{name}</h5>
            {m.outcome === "agree" ? <p className="row-meta">{t("receipt.compare.matches")}</p>
              : !mine.length ? <p className="row-meta">{t(m.visitId ? "receipt.compare.onlyVisit" : "receipt.compare.onlyDocument")}</p>
              : mine.map((row) => {
                const choice = choiceFor(state, row);
                const said = visit?.evidence[row.field] ?? null;
                const unclearSaid = visit?.ambiguous.find((a) => a.field === row.field)?.quote ?? null;
                const written = doc?.evidence[row.field] ?? null;
                const unclearWritten = doc?.ambiguous.find((a) => a.field === row.field)?.quote ?? null;
                return (
                  <fieldset key={row.id} className="field">
                    <legend>{fieldLabel(row.field, t)}</legend>
                    <div style={sideStyle}>
                      <div style={{ minWidth: 0 }}>
                        <p className="hint">{t("receipt.compare.said")}</p>
                        <p className="row-title" lang={lang}>{shown(visit, row.field, t) ?? t(unclearSaid ? "receipt.compare.notClear" : "receipt.compare.notGiven")}</p>
                        {(said?.quote ?? unclearSaid) && <q className="evidence-quote" lang={lang} style={{ overflowWrap: "anywhere" }}>{said?.quote ?? unclearSaid}</q>}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p className="hint">{t("receipt.compare.onPrescription")}</p>
                        <p className="row-title">{shown(doc, row.field, t) ?? t(unclearWritten ? "receipt.compare.notClear" : "receipt.compare.notGiven")}</p>
                        {written ? <DocumentEvidence evidence={written} box={state.boxes.get(written.segmentId)} imageUrl={imageUrl} locale={locale} />
                          : unclearWritten && <q lang={scriptLang(unclearWritten, locale)} style={{ overflowWrap: "anywhere" }}>{unclearWritten}</q>}
                      </div>
                    </div>
                    {/* Nothing is preselected: the prescription is never assumed to be more reliable. */}
                    <label className="choice">
                      <input type="radio" name={row.id} checked={choice === "visit"} disabled={row.visit === null} onChange={() => onChoose(row, "visit")} />
                      {t("receipt.compare.useSaid")}
                    </label>
                    <label className="choice">
                      <input type="radio" name={row.id} checked={choice === "document"} disabled={row.document === null} onChange={() => onChoose(row, "document")} />
                      {t("receipt.compare.usePrescription")}
                    </label>
                    <label className="choice">
                      <input type="radio" name={row.id} checked={choice === "later"} onChange={() => onChoose(row, "later")} />
                      {t("receipt.compare.later")}
                    </label>
                  </fieldset>
                );
              })}
          </section>
        );
      })}
    </div>
  );
}

const hasOcr = (d: StoredDocument) => !!d.ocr?.lines.length;

export function SourceComparison({ transcript, proposals, lang, value, onChange }: {
  transcript: TranscriptRevision;
  proposals: ReadonlyMap<string, Proposal>;
  lang: string;
  value: CompareState | null;
  onChange: (next: CompareState | null) => void;
}) {
  const t = useT();
  const { active, documents, session: manager } = useProfiles();
  const session = useSession();
  const locale: LocaleCode = active?.locale ?? "en-IN";
  const [docs, setDocs] = useState<StoredDocument[]>([]);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const task = useRef<AbortController | null>(null);
  const profileId = session.profileId;
  const shownDoc = docs.find((d) => d.id === value?.documentId);
  const imageUrl = useObjectUrl(profileId ?? "", value?.documentId ?? "", !!profileId && shownDoc?.mime === "image/jpeg");

  useEffect(() => {
    if (!documents || !profileId) return;
    let live = true;
    manager.guard(session, documents.list(profileId, { type: "prescription" })).then(
      (list) => { if (live) setDocs(list.filter(hasOcr)); },
      () => undefined,
    );
    return () => { live = false; };
  }, [documents, manager, session, profileId, value?.documentId]);
  useEffect(() => () => task.current?.abort(), []);

  if (!docs.length && !value) return null;
  const server = currentMode() !== "device_only";
  const doc = docs.find((d) => d.id === picked) ?? null;

  async function compare() {
    if (!doc || !profileId || running || (server && !consent)) return;
    task.current?.abort();
    const controller = new AbortController();
    task.current = controller;
    setRunning(true);
    setFailed(false);
    try {
      const next = await runComparison({
        doc, visit: visitSuggestions(proposals), visitRevision: transcript.revision, profileId, locale,
        timezone: active?.timezone ?? "Asia/Kolkata", manager, session, signal: controller.signal,
      });
      if (controller.signal.aborted || !manager.isCurrent(session)) return;
      onChange(next);
      setOpen(false);
    } catch {
      if (!controller.signal.aborted && manager.isCurrent(session)) setFailed(true);
    } finally {
      if (task.current === controller) task.current = null;
      if (!controller.signal.aborted && manager.isCurrent(session)) setRunning(false);
    }
  }

  const docLabel = (d: StoredDocument) => d.docDate
    ? t("receipt.compare.docDated", { date: formatDate(`${d.docDate}T00:00:00Z`, locale, "UTC") })
    : t("receipt.compare.docUndated");

  return (
    <section aria-label={t("receipt.compare.title")} style={{ marginBlockStart: 16 }}>
      {!open && <button type="button" className="button" aria-expanded={false} onClick={() => { setOpen(true); setFailed(false); }}>
        {t(value ? "receipt.compare.chooseAgain" : "receipt.compare.action")}
      </button>}
      {open && <div className="form">
        <fieldset className="field" disabled={running}>
          <legend>{t("receipt.compare.pick")}</legend>
          {docs.map((d) => <label key={d.id} className="choice">
            <input type="radio" name="compare-document" checked={picked === d.id} onChange={() => setPicked(d.id)} />
            <span>{docLabel(d)}{d.facility && <span className="hint" style={{ display: "block" }}>{d.facility}</span>}</span>
          </label>)}
        </fieldset>
        <p className="hint">{t(server ? "receipt.compare.placeServer" : "receipt.compare.placeDevice")}</p>
        {server && <label className="choice">
          <input type="checkbox" checked={consent} disabled={running} onChange={(e) => setConsent(e.target.checked)} />
          {t("receipt.compare.consent")}
        </label>}
        <div className="actions">
          <button type="button" className="button button-primary" disabled={!doc || running || (server && !consent)} aria-busy={running}
            onClick={() => void compare()}>{t(running ? "receipt.compare.running" : "receipt.compare.run")}</button>
          <button type="button" className="button" onClick={() => { task.current?.abort(); setRunning(false); setOpen(false); }}>
            {t("receipt.visitReview.cancel")}
          </button>
        </div>
        {failed && <p role="alert">{t("receipt.compare.failed")}</p>}
      </div>}
      {value && !open && <ComparisonView state={value} lang={lang} locale={locale} imageUrl={imageUrl} t={t}
        onChoose={(row, choice) => onChange(choose(value, row, choice))} />}
    </section>
  );
}

/**
 * The prefill for the current medication item. When it has resolutions, the
 * receipt waits until the document version has been read again, so a deleted or
 * edited prescription never prefills a value.
 */
export function useComparedPrefill(state: CompareState | null, onChange: (next: CompareState | null) => void, proposal: Proposal | null | undefined, visitRevision: number) {
  const { documents, session: manager } = useProfiles();
  const session = useSession();
  const id = proposal?.kind === "medication" ? proposal.id : null;
  const token = id ? JSON.stringify(resolutionsFor(state, id)) : "";
  const [opened, setOpened] = useState<{ id: string; token: string; result: Omit<Prefilled, "next"> } | null>(null);
  const latest = useRef({ state, onChange, proposal });
  useEffect(() => { latest.current = { state, onChange, proposal }; });

  useEffect(() => {
    if (!id || token === "[]") return;
    let live = true;
    const { state: now, proposal: p } = latest.current;
    if (!now || p?.kind !== "medication") return;
    const read = documents && session.profileId
      ? manager.guard(session, documents.get(session.profileId, now.documentId))
      : Promise.resolve(null);
    read.catch(() => null).then((doc) => {
      if (!live || !manager.isCurrent(session)) return;
      const result = prefillOnOpen(now, prefill(p), { visitRevision, documentVersion: versionOf(doc) });
      // After a drop the item has no resolutions left, so the message stays keyed to an empty token.
      setOpened({ id, token: result.changed ? "[]" : token, result });
      if (result.next !== now) latest.current.onChange(result.next);
    });
    return () => { live = false; };
  }, [id, token, documents, manager, session, visitRevision]);

  if (!id || !proposal || proposal.kind !== "medication") return { ready: true, suggestion: null, fromPrescription: [] as MedField[], changed: false };
  if (opened?.id === id && opened.token === token) return { ready: true, ...opened.result };
  if (token === "[]") return { ready: true, suggestion: prefill(proposal), fromPrescription: [] as MedField[], changed: false };
  return { ready: false, suggestion: null, fromPrescription: [] as MedField[], changed: false };
}

export function PrefillNotice({ fromPrescription, changed, onChooseAgain }: { fromPrescription: MedField[]; changed: boolean; onChooseAgain: () => void }) {
  const t = useT();
  const locale = useProfiles().active?.locale ?? "en-IN";
  if (changed) return <div role="status">
    <p>{t("receipt.compare.changed")}</p>
    <button type="button" className="link-button" onClick={onChooseAgain}>{t("receipt.compare.chooseAgain")}</button>
  </div>;
  if (!fromPrescription.length) return null;
  const fields = new Intl.ListFormat(locale, { type: "conjunction" }).format(fromPrescription.map((f) => fieldLabel(f, t)));
  return <p className="hint" role="status">{t("receipt.compare.prefilled", { fields })}</p>;
}
