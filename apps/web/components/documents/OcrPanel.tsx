"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import type { OcrLine, StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { ShortLocale } from "@/lib/i18n/types";
import { languagesFor } from "@/lib/ocr/languages";
import { OcrLineLimitError, tesseractEngine } from "@/lib/ocr/tesseract";
import type { Session } from "@/lib/session/session";
import styles from "./documents.module.css";

const choices = ["en", "ml", "hi"] as const;

function lineLanguage(text: string) {
  if (/\p{Script=Malayalam}/u.test(text)) return "ml";
  if (/\p{Script=Devanagari}/u.test(text)) return "hi";
  if (/[A-Za-z]/.test(text)) return "en";
}

const sameBox = (a?: OcrLine["box"] | null, b?: OcrLine["box"] | null) =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export function OcrPanel({ doc, session, url, imageAlt, hideImage = false, activeBox = null, onFocusBox, renderFields }: {
  doc: StoredDocument;
  session: Session;
  url: string | null;
  imageAlt: string;
  hideImage?: boolean;
  activeBox?: OcrLine["box"] | null;
  onFocusBox?: (box: OcrLine["box"] | null, quote?: string) => void;
  renderFields: (saved: StoredDocument) => ReactNode;
}) {
  const t = useT();
  const { active, documents, session: manager } = useProfiles();
  const [language, setLanguage] = useState<ShortLocale>(active?.locale === "ml-IN" ? "ml" : active?.locale === "hi-IN" ? "hi" : "en");
  const [saved, setSaved] = useState<StoredDocument | null>(null);
  const [phase, setPhase] = useState<"reading" | "saving" | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [skippedLines, setSkippedLines] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const task = useRef<AbortController | null>(null);
  const photo = useRef<HTMLDivElement | null>(null);
  const { id, profileId, width, height } = doc;
  const ocr = saved?.ocr;
  useEffect(() => {
    if (!documents) return;
    let live = true;
    void manager.guard(session, documents.get(profileId, id)).then(
      (current) => { if (live) setSaved(current); },
      () => { if (live && manager.isCurrent(session)) setNotice("ocr.loadError"); },
    );
    return () => {
      live = false;
      task.current?.abort();
    };
  }, [documents, id, manager, profileId, session]);

  const box = ocr?.lines.find((line) => line.id === selected)?.box;
  const isPhoto = width !== null && height !== null;

  async function read() {
    if (!documents || !saved || width === null || height === null || task.current || phase) return;
    const controller = new AbortController();
    task.current = controller;
    const signal = AbortSignal.any([controller.signal, session.signal]);
    setPhase("reading");
    setNotice(null);
    try {
      const file = await manager.guard(session, documents.blob(doc.profileId, doc.id));
      if (!file) throw new Error("Photo unavailable");
      const read = await manager.guard(session, tesseractEngine.recognize({
        blob: file.blob, width, height, languages: languagesFor(language),
      }, signal));
      if (signal.aborted) return;
      setPhase("saving");
      const updated = await manager.commit(session, (pid) => documents.attachOcr(pid, doc.id, read.result));
      if (signal.aborted) return;
      setSelected(null);
      onFocusBox?.(null);
      setSkippedLines(read.skippedLines);
      setSaved(updated);
    } catch (error) {
      if (!signal.aborted) setNotice(error instanceof OcrLineLimitError ? "ocr.limit" : "ocr.readError");
    } finally {
      task.current = null;
      if (manager.isCurrent(session)) setPhase(null);
    }
  }

  async function remove() {
    if (!documents || phase) return;
    setPhase("saving");
    setNotice(null);
    try {
      const updated = await manager.commit(session, (pid) => documents.clearOcr(pid, doc.id));
      setSelected(null);
      onFocusBox?.(null);
      setSkippedLines(0);
      setSaved(updated);
    } catch {
      if (manager.isCurrent(session)) setNotice("ocr.removeError");
    } finally {
      if (manager.isCurrent(session)) setPhase(null);
    }
  }

  const photoAndText = (
    <section className="form" aria-label={t("ocr.title")} style={{ minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {!hideImage && isPhoto && url && (
        <div ref={photo} style={{ position: "relative", justifySelf: "center", width: "fit-content", maxWidth: "100%" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.image} src={url} alt={imageAlt} />
          {box && (
            <span
              aria-hidden="true"
              style={{
                position: "absolute", pointerEvents: "none", left: `${box.x * 100}%`, top: `${box.y * 100}%`,
                width: `${box.w * 100}%`, height: `${box.h * 100}%`, border: "2px solid #ffdb70", boxShadow: "0 0 0 1px #241900",
              }}
            />
          )}
        </div>
      )}
      {isPhoto ? (
        <>
          <p className="hint">{t("ocr.deviceDescription")}</p>
          <fieldset className="field" disabled={phase !== null}>
            <legend>{t("ocr.language")}</legend>
            {choices.map((choice) => (
              <label className="choice" key={choice}>
                <input type="radio" name="ocr-language" checked={language === choice} onChange={() => setLanguage(choice)} />
                {t(`ocr.language.${choice}`)}
              </label>
            ))}
          </fieldset>
          <div className="sheet-actions sheet-actions-row" style={{ flexWrap: "wrap" }}>
            {phase === "reading" ? (
              <button type="button" className="button button-glass" onClick={() => task.current?.abort()}>
                {t("ocr.cancel")}
              </button>
            ) : (
              <button type="button" className="button button-primary button-large" disabled={!url || !saved || phase !== null} onClick={() => void read()}>
                {t(ocr ? "ocr.again" : "ocr.read")}
              </button>
            )}
            {ocr && (
              <button type="button" className="button button-glass" disabled={phase !== null} onClick={() => void remove()}>
                {t("ocr.remove")}
              </button>
            )}
          </div>
        </>
      ) : <p className="hint">{t("ocr.photoOnly")}</p>}
      <div role="status">
        {phase && t(phase === "reading" ? "ocr.reading" : "ocr.saving")}
        {skippedLines > 0 && !phase && <p className="hint">{t("ocr.skipped", { count: skippedLines })}</p>}
      </div>
      {notice && <p className="notice" role="alert">{t(notice)}</p>}
      {(isPhoto || ocr) && <p className="hint">{t("ocr.warning")}</p>}
      {ocr && (
        <>
          <h3>{t("ocr.title")}</h3>
          <p className="row-meta">{t(ocr.processingPlace === "device" ? "ocr.device" : "ocr.external")}</p>
          {ocr.lines.length > 0 ? (
            <ul className="rows">
              {ocr.lines.map((line) => (
                <li key={line.id} lang={lineLanguage(line.text)} style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
                  {isPhoto ? (
                    <button
                      type="button"
                      className="button button-glass"
                      aria-pressed={activeBox ? sameBox(activeBox, line.box) : selected === line.id}
                      onClick={() => {
                        const isSame = activeBox ? sameBox(activeBox, line.box) : selected === line.id;
                        setSelected(isSame ? null : line.id);
                        onFocusBox?.(isSame ? null : line.box, isSame ? undefined : line.text);
                        if (!hideImage && !isSame) photo.current?.scrollIntoView({ block: "nearest" });
                      }}
                      style={{ maxWidth: "100%", textAlign: "start", justifyContent: "start", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                    >
                      {line.text}
                    </button>
                  ) : line.text}
                </li>
              ))}
            </ul>
          ) : <p>{t("ocr.empty")}</p>}
        </>
      )}
    </section>
  );
  return (
    <>
      {photoAndText}
      {saved && renderFields(saved)}
    </>
  );
}
