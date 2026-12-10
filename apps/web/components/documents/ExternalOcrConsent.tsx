"use client";

import { useRef, useState } from "react";
import { OcrStatus } from "@sva/contracts";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { useT } from "@/lib/i18n/context";
import { ExternalOcrError } from "@/lib/ocr/external";
import styles from "./documents.module.css";

export function ExternalOcrConsent({ status, onCancel, onConfirm }: {
  status: ReturnType<typeof OcrStatus.parse>;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const t = useT();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"limit" | "size" | "unavailable" | "error" | null>(null);
  const sending = useRef(false);
  useReturnFocus(true);

  async function send() {
    if (!checked || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setChecked(false);
      setError(e instanceof ExternalOcrError && e.status === 429 ? "limit" :
        e instanceof ExternalOcrError && e.status === 413 ? "size" :
        e instanceof ExternalOcrError && e.status === 503 ? "unavailable" : "error");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.reviewPanel} aria-label={t("ocrExternal.title")}>
      <h3>{t("ocrExternal.title")}</h3>
      <p>{t("ocrExternal.disclosure")}</p>
      <p className="hint">{t("ocrExternal.limits", { size: (status.maxBytes / 1000000).toLocaleString(), pages: status.maxPages })}</p>
      <label className="choice">
        <input type="checkbox" checked={checked} disabled={busy} onChange={(event) => setChecked(event.target.checked)} />
        {t("ocrExternal.consent")}
      </label>
      <div className={styles.controlRow}>
        <button type="button" className="button button-glass" style={{ minHeight: 44 }} onClick={onCancel}>{t("ocrExternal.cancel")}</button>
        <button type="button" className="button button-primary" style={{ minHeight: 44 }} disabled={!checked || busy} onClick={() => void send()}>{t("ocrExternal.send")}</button>
      </div>
      <div aria-live="polite">{busy ? t("ocrExternal.reading") : error ? t(`ocrExternal.${error}`) : null}</div>
    </section>
  );
}
