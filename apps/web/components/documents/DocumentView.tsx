"use client";

import { Check, Download, ExternalLink, FileText, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import type { OcrLine, StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fmtDate, localDateIn } from "@/lib/plan/dates";
import { type Session, StaleSessionError } from "@/lib/session/session";
import { BillFields } from "./BillFields";
import { clean, DocumentFields, type Fields } from "./DocumentFields";
import { DocumentProposals } from "./DocumentProposals";
import styles from "./DocumentsOverhaul.module.css";
import { OcrPanel } from "./OcrPanel";
import { fileExt, TYPE_KEY, useObjectUrl } from "./labels";

type Mode = "view" | "edit" | "confirm";

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function DocumentView({
  doc,
  session,
  onClose,
  onChanged,
  onDeleted,
  onBillConfirmed,
  onLinkReport,
}: {
  doc: StoredDocument;
  session: Session;
  onClose: () => void;
  onChanged: () => void;
  onDeleted: (typeLabel: string) => void;
  onBillConfirmed: () => void;
  onLinkReport?: (doc: StoredDocument) => void;
}) {
  const t = useT();
  const { active, documents, plans, session: manager } = useProfiles();
  const [mode, setMode] = useState<Mode>("view");
  const [fields, setFields] = useState<Fields>({ type: doc.type, docDate: doc.docDate ?? "", validUntil: doc.validUntil ?? "", facility: doc.facility ?? "", notes: doc.notes ?? "" });
  const [focused, setFocused] = useState<{ box: OcrLine["box"]; quote?: string } | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const url = useObjectUrl(doc.profileId, doc.id, active?.id === doc.profileId);
  if (!active || !documents) return null;
  const isPdf = doc.mime === "application/pdf";
  const isPhoto = doc.width !== null && doc.height !== null;
  const type = t(TYPE_KEY[doc.type]);
  const date = doc.docDate ? fmtDate(doc.docDate) : t("documents.noDate");

  const run = async (work: (pid: string) => Promise<unknown>, fail: MessageKey, ok: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await manager.commit(session, work);
      ok();
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setBusy(false);
      setError(fail);
    }
  };

  const save = () =>
    run(
      (pid) =>
        documents.update(pid, doc.id, {
          type: fields.type ?? doc.type,
          docDate: clean(fields.docDate),
          validUntil: clean(fields.validUntil),
          facility: clean(fields.facility),
          notes: clean(fields.notes),
        }),
      "documents.error.save",
      onChanged,
    );
  const remove = () => run((pid) => documents.remove(pid, doc.id), "documents.error.delete", () => onDeleted(type));

  const download = async () => {
    setError(null);
    try {
      const r = await manager.guard(session, documents.blob(doc.profileId, doc.id));
      if (!r) return setError("documents.error.read");
      const u = URL.createObjectURL(r.blob);
      const a = document.createElement("a");
      a.href = u;
      a.download = `sva-${doc.type}-${doc.docDate ?? doc.id.slice(0, 8)}.${fileExt(doc.mime)}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 10000);
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setError("documents.error.read");
    }
  };

  return (
    <Sheet title={t("documents.view.title")} icon={<FileText size={20} strokeWidth={1.75} />} onClose={onClose}>
      {mode === "confirm" ? (
        <div className="form" role="group" aria-label={t("documents.confirm.title")}>
          <p className="step-question">{t("documents.confirm.title")}</p>
          <p>{t("documents.confirm.body", { type, date })}</p>
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={() => setMode("view")}>
              {t("documents.confirm.no")}
            </button>
            <button type="button" className="button button-danger button-large" disabled={busy} onClick={() => void remove()}>
              <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("documents.confirm.yes")}
            </button>
          </div>
        </div>
      ) : mode === "edit" ? (
        <div className="form">
          <DocumentFields value={fields} today={localDateIn(new Date(), active.timezone)} onChange={setFields} idPrefix="edit-doc" />
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={() => setMode("view")}>
              {t("documents.cancel")}
            </button>
            <button type="button" className="button button-primary button-large" disabled={!fields.type || busy} onClick={() => void save()}>
              <Check size={18} strokeWidth={2} aria-hidden="true" />
              {t("documents.save")}
            </button>
          </div>
        </div>
      ) : (
        <div className={`${styles.wideSheet} ${isPhoto && url ? styles.viewerSplit : styles.viewerDetails}`}>
          {isPhoto && url && (
            <div className={styles.viewerPane}>
              <div className={styles.imageStage}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={styles.viewerImage} src={url} alt={t("documents.view.imageAlt", { type })} />
                {focused?.box && (
                  <span
                    aria-hidden="true"
                    className={styles.highlightBox}
                    style={{
                      left: `${focused.box.x * 100}%`,
                      top: `${focused.box.y * 100}%`,
                      width: `${focused.box.w * 100}%`,
                      height: `${focused.box.h * 100}%`,
                    }}
                  />
                )}
              </div>
              {focused && (
                <div className={styles.highlightMeta}>
                  <span>
                    {t("documents.viewer.highlight")}
                    {focused.quote ? `: ${focused.quote}` : ""}
                  </span>
                  <button type="button" className="button button-ghost button-small" onClick={() => setFocused(null)}>
                    {t("documents.viewer.clearHighlight")}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className={styles.viewerDetails}>
            <OcrPanel
              doc={doc}
              session={session}
              url={url}
              imageAlt={t("documents.view.imageAlt", { type })}
              hideImage={isPhoto && !!url}
              activeBox={focused?.box ?? null}
              onFocusBox={(box, quote) => setFocused(box ? { box, quote } : null)}
              renderFields={(saved) => {
                if (saved.type === "bill") return <BillFields doc={saved} session={session} onConfirmed={onBillConfirmed} />;
                if (saved.type === "lab_report" && onLinkReport) {
                  return <button type="button" className="button" onClick={() => onLinkReport(saved)}>{t("walkthrough.reportLink")}</button>;
                }
                const firstLine = saved.ocr?.lines[0];
                if (saved.type !== "prescription" || !firstLine || !plans) return null;
                return (
                  <DocumentProposals
                    key={firstLine.id}
                    doc={saved}
                    imageUrl={url}
                    session={session}
                    manager={manager}
                    plans={plans}
                    locale={active.locale}
                    timezone={active.timezone}
                    activeBox={focused?.box ?? null}
                    onFocusBox={(box, quote) => setFocused(box ? { box, quote } : null)}
                  />
                );
              }}
            />
            {isPdf && url && (
              <a className="button button-glass button-large" href={url} target="_blank" rel="noopener">
                <ExternalLink size={18} strokeWidth={1.75} aria-hidden="true" />
                {t("documents.view.openPdf")}
              </a>
            )}
            <dl className="receipt-fields">
              <div className="receipt-field">
                <dt>{t("documents.field.type")}</dt>
                <dd>{type}</dd>
              </div>
              <div className="receipt-field">
                <dt>{t("documents.field.date")}</dt>
                <dd>{date}</dd>
              </div>
              {doc.facility && (
                <div className="receipt-field">
                  <dt>{t("documents.field.facility")}</dt>
                  <dd>{doc.facility}</dd>
                </div>
              )}
              {doc.notes && (
                <div className="receipt-field">
                  <dt>{t("documents.field.notes")}</dt>
                  <dd>{doc.notes}</dd>
                </div>
              )}
              <div className="receipt-field">
                <dt>{t("documents.view.size")}</dt>
                <dd>{kb(doc.byteSize)}</dd>
              </div>
            </dl>
            <div className="sheet-actions sheet-actions-row" style={{ flexWrap: "wrap" }}>
              <button type="button" className="button button-glass" onClick={() => setMode("edit")}>
                <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("documents.view.edit")}
              </button>
              <button type="button" className="button button-glass" onClick={() => void download()}>
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("documents.view.download")}
              </button>
              <button type="button" className="button button-danger" onClick={() => setMode("confirm")}>
                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("documents.view.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
      {error && (
        <p className="notice" role="alert">
          {t(error)}
        </p>
      )}
    </Sheet>
  );
}
