"use client";

import { Camera, Check, FileText, FileUp, Images, Plus } from "lucide-react";
import { type DragEvent, useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { DocumentRejected } from "@/lib/db/documents";
import { FileRejected, type Prepared, prepareFile } from "@/lib/documents/image";
import { checkRoom } from "@/lib/documents/storage";
import { useT } from "@/lib/i18n/context";
import { localDateIn } from "@/lib/plan/dates";
import { type DocumentSource, pickDocumentFile } from "@/lib/platform/camera";
import { type Session, StaleSessionError } from "@/lib/session/session";
import { clean, DocumentFields, EMPTY_FIELDS, type Fields } from "./DocumentFields";
import styles from "./DocumentsOverhaul.module.css";
import type { MessageKey } from "@/lib/i18n/messages";

type Step = { kind: "source" } | { kind: "preparing" } | { kind: "form"; file: Prepared; previewUrl: string | null };

const SOURCES = [
  { src: "camera", label: "documents.source.camera", icon: Camera },
  { src: "library", label: "documents.source.library", icon: Images },
  { src: "file", label: "documents.source.file", icon: FileUp },
] as const satisfies readonly { src: DocumentSource; label: MessageKey; icon: unknown }[];

// Pick a file, prepare it on the device, then tag it. Nothing leaves the device; a save goes
// through `commit` for the session the sheet was opened in, so a profile switch drops it.
export function AddDocumentSheet({ session, onClose, onSaved }: { session: Session; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const { active, documents, session: manager } = useProfiles();
  const [step, setStep] = useState<Step>({ kind: "source" });
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const previewUrl = step.kind === "form" ? step.previewUrl : null;
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  if (!active || !documents) return null;
  const today = localDateIn(new Date(), active.timezone);

  const processFile = async (f: File) => {
    setError(null);
    setStep({ kind: "preparing" });
    try {
      const prepared = await manager.guard(session, prepareFile(f));
      const url = prepared.mime === "application/pdf" ? null : URL.createObjectURL(prepared.blob);
      setStep({ kind: "form", file: prepared, previewUrl: url });
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setError(e instanceof FileRejected && e.reason === "too_large" ? "documents.error.tooLarge" : "documents.error.unsupported");
      setStep({ kind: "source" });
    }
  };

  const choose = async (src: DocumentSource) => {
    setError(null);
    const f = await pickDocumentFile(src);
    if (!f) return;
    await processFile(f);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (step.kind === "preparing") return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) void processFile(dropped);
  };

  const save = async (file: Prepared) => {
    if (!fields.type || busy) return;
    const type = fields.type;
    setBusy(true);
    setError(null);
    try {
      if (!(await checkRoom(file.blob.size))) throw new DocumentRejected("quota");
      await manager.commit(session, (pid) =>
        documents.add(pid, { type, docDate: clean(fields.docDate), facility: clean(fields.facility), notes: clean(fields.notes), ...file }),
      );
      onSaved();
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setBusy(false);
      setError(e instanceof DocumentRejected && e.reason === "quota" ? "documents.error.quota" : e instanceof DocumentRejected && e.reason === "profile" ? "documents.error.profile" : "documents.error.save");
    }
  };

  return (
    <Sheet title={t("documents.sheet.add")} icon={<Plus size={20} strokeWidth={1.75} />} onClose={onClose}>
      {step.kind !== "form" && (
        <div
          className={`${styles.dropZone} ${dragActive ? styles.dropZoneActive : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragActive) setDragActive(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragActive(false);
          }}
          onDrop={handleDrop}
        >
          <p className="step-question">{t("documents.source.heading")}</p>
          {SOURCES.map(({ src, label, icon: Icon }) => (
            <button key={src} type="button" className="button button-glass button-large button-block" disabled={step.kind === "preparing"} onClick={() => void choose(src)}>
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {t(label)}
            </button>
          ))}
          <p className="hint">{t("documents.dropHint")}</p>
          {step.kind === "preparing" && (
            <p className="hint" role="status">
              {t("documents.preparing")}
            </p>
          )}
          <p className="hint">{t("documents.deviceOnly")}</p>
        </div>
      )}
      {step.kind === "form" && (
        <div className={`form ${step.previewUrl ? styles.wideSheet : ""}`}>
          <div className={step.previewUrl ? styles.addSplit : "form"}>
            {step.previewUrl ? (
              <div className={styles.addPreviewCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={step.previewUrl} alt={t("documents.previewAlt")} className={styles.addPreviewImg} />
              </div>
            ) : (
              <p className="hint" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("documents.pdf")}
              </p>
            )}
            <div className="form">
              <DocumentFields value={fields} today={today} onChange={setFields} idPrefix="add-doc" />
              {!fields.type && <p className="hint">{t("documents.typeRequired")}</p>}
              <p className="hint">{t("documents.deviceOnly")}</p>
            </div>
          </div>
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="button button-ghost" onClick={onClose}>
              {t("documents.cancel")}
            </button>
            <button type="button" className="button button-primary button-large" disabled={!fields.type || busy} onClick={() => void save(step.file)}>
              <Check size={18} strokeWidth={2} aria-hidden="true" />
              {busy ? t("documents.saving") : t("documents.save")}
            </button>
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
