"use client";

import { MessageCircle, MessageSquare } from "lucide-react";
import { smsHref, sosMessageBody, whatsAppHref, type SosRecipient } from "@/lib/emergency/sosMessage";
import { useT, useTFor } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";
import { platformName } from "@/lib/platform/runtime";
import type { SosLocation } from "@/lib/sos/machine";
import styles from "./Sos.module.css";
import type { TextStatus } from "./useSos";

const isIOS = (): boolean => platformName() === "ios" || (typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent));

// The status line plus one SMS and one WhatsApp button per opted-in contact. Links open the person's own apps with the fixed text; Sva sends nothing from here.
export function ContactTexts({ recipients, locale, location, texts }: { recipients: SosRecipient[]; locale: LocaleCode; location: SosLocation | null; texts: TextStatus }) {
  const t = useT();
  const cardT = useTFor(locale);
  if (recipients.length === 0) return null;
  const body = sosMessageBody(cardT, location);
  const ios = isIOS();
  const names = recipients.map((r) => r.name).join(", ");
  const line = texts === "sent" ? t("sos.texts.sent", { names }) : texts === "failed" ? t("sos.texts.failed") : t("sos.texts.messaging", { names });
  return (
    <div className={styles.texts}>
      <p role="status" className={styles.status}>
        {line}
      </p>
      <ul className={styles.textRows}>
        {recipients.map((r) => (
          <li key={`${r.name}:${r.phone}`} className={styles.textRow}>
            <span className={styles.textName}>{r.name}</span>
            <a className={styles.textBtn} href={smsHref(r.phone, body, ios)} aria-label={t("sos.texts.smsAria", { name: r.name })}>
              <MessageSquare size={20} strokeWidth={1.75} aria-hidden="true" />
              {t("sos.texts.sms")}
            </a>
            <a className={styles.textBtn} href={whatsAppHref(r.phone, body)} target="_blank" rel="noopener noreferrer" aria-label={t("sos.texts.whatsappAria", { name: r.name })}>
              <MessageCircle size={20} strokeWidth={1.75} aria-hidden="true" />
              {t("sos.texts.whatsapp")}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
