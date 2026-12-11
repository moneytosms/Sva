"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { sendAdminInvite } from "@/lib/account/admin";
import { LANG, LOCALE_NAMES } from "@/components/consultation/labels";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import styles from "./Admin.module.css";

const LOCALES = ["en-IN", "ml-IN", "hi-IN"] as const;
type InviteLocale = (typeof LOCALES)[number];
type Status = "idle" | "sending" | "sent" | "invalid" | "failed";

const STATUS_KEY: Partial<Record<Status, MessageKey>> = {
  sent: "admin.invite.sent",
  invalid: "admin.invite.invalid",
  failed: "admin.invite.failed",
};

// The email is never echoed in the status message.
export function AdminInvite() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [locale, setLocale] = useState<InviteLocale>("en-IN");
  const [status, setStatus] = useState<Status>("idle");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("sending");
    sendAdminInvite(email, locale).then((r) => {
      if (!mounted.current) return;
      if (r.ok) {
        setEmail("");
        setStatus("sent");
      } else {
        setStatus(r.code === "INVALID_INPUT" ? "invalid" : "failed");
      }
    });
  };

  const message = STATUS_KEY[status];

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span>{t("admin.invite.email")}</span>
        <input
          type="email"
          autoComplete="off"
          required
          className={styles.input}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span>{t("admin.invite.language")}</span>
        <select
          className={styles.input}
          value={locale}
          onChange={(e) =>
            setLocale(LOCALES.find((l) => l === e.target.value) ?? "en-IN")
          }
        >
          {LOCALES.map((code) => (
            <option key={code} value={code} lang={LANG[code]}>
              {LOCALE_NAMES[code]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="button button-primary"
        disabled={status === "sending"}
      >
        {t("admin.invite.submit")}
      </button>
      <p
        className={
          status === "invalid" || status === "failed" ? "notice" : "hint"
        }
        aria-live="polite"
      >
        {message ? t(message) : ""}
      </p>
    </form>
  );
}
