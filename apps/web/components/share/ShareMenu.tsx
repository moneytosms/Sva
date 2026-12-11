"use client";

import { Copy, MessageCircle, Share2, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { waLink } from "@/lib/platform/share";
import styles from "./ShareMenu.module.css";

type Props = { url: string; title: string; message: string };

// One Share button; the ways to send it appear only after the user asks. Sva sends nothing itself:
// WhatsApp opens with the text ready, the system sheet hands it to the app the user picks.
export function ShareMenu({ url, title, message }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [copy, setCopy] = useState<"copied" | "failed" | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLAnchorElement>(null);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (open) firstRef.current?.focus();
  }, [open]);

  const copyLink = () => {
    if (!navigator.clipboard) {
      setCopy("failed");
      return;
    }
    navigator.clipboard.writeText(url).then(
      () => setCopy("copied"),
      () => setCopy("failed"),
    );
  };

  const more = () => {
    navigator.share({ title, url }).catch(() => undefined);
  };

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className={styles.menu} onKeyDown={(e) => open && e.key === "Escape" && (e.stopPropagation(), close())}>
      <button ref={buttonRef} type="button" className={`button button-primary ${styles.share}`} aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
        {t("circle.invite.share")}
      </button>
      {open && (
        <div className={styles.options} role="group" aria-label={t("circle.share.options")}>
          <a ref={firstRef} className={styles.option} href={waLink(message)} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={20} strokeWidth={1.75} aria-hidden="true" />
            {t("circle.share.whatsapp")}
          </a>
          <button type="button" className={styles.option} onClick={copyLink}>
            <Copy size={20} strokeWidth={1.75} aria-hidden="true" />
            {t("circle.invite.copyLink")}
          </button>
          {canShare && (
            <button type="button" className={styles.option} onClick={more}>
              <Smartphone size={20} strokeWidth={1.75} aria-hidden="true" />
              {t("circle.share.more")}
            </button>
          )}
          <p className="hint">{t("circle.share.note")}</p>
        </div>
      )}
      <p role="status" aria-live="polite" className="hint">
        {copy === "copied" ? t("circle.invite.copied") : copy === "failed" ? t("circle.invite.copyFailed") : ""}
      </p>
      {copy === "failed" && (
        <label className="field">
          <span className="field-label">{t("circle.invite.linkLabel")}</span>
          <input className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ overflowWrap: "anywhere" }} />
        </label>
      )}
    </div>
  );
}
