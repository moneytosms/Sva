"use client";

import { LogIn, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { AccountFailure } from "@/lib/account/client";
import { safeNext } from "@/lib/account/returnUrl";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import styles from "./Account.module.css";

export type MessageKey = Parameters<ReturnType<typeof useT>>[0];

// Server codes become one plain sentence each. The raw server message is never shown: it is
// English and not written for this screen.
export function failureKey(
  f: AccountFailure,
  step: "email" | "code" | "delete",
): MessageKey {
  if (f.code === "INVALID_INPUT") {
    if (step === "email") return "account.error.invalidEmail";
    if (step === "code") return "account.error.invalidCode";
    return "account.error.generic";
  }
  // Better Auth answers 403 once a code has been tried too often; a new code is the only way on.
  if (f.code === "FORBIDDEN" && step === "code")
    return "account.error.codeExpired";
  if (f.code === "RATE_LIMITED") return "account.error.rateLimited";
  if (f.code === "NETWORK" || f.code === "ABORTED")
    return "account.error.network";
  return "account.error.generic";
}

// Inline Ayu mark using the canonical Porcelain & Navy + Ayu Pink tokens (assets/masters/ayu.svg).
export function AyuMark() {
  return (
    <span className={styles.ayuBadge} aria-hidden="true">
      <svg viewBox="0 0 64 64" width="40" height="40" fill="none">
        <path d="M16 26c-6-4-10-4-11-1 3 2 6 3 9 5" stroke="#e88aa3" strokeWidth="4" strokeLinecap="round" />
        <path d="M15 33c-7-1-10 1-10 4 4 0 7 0 10 0" stroke="#f29bb0" strokeWidth="4" strokeLinecap="round" />
        <path d="M48 26c6-4 10-4 11-1-3 2-6 3-9 5" stroke="#e88aa3" strokeWidth="4" strokeLinecap="round" />
        <path d="M49 33c7-1 10 1 10 4-4 0-7 0-10 0" stroke="#f29bb0" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="32" cy="34" rx="19" ry="16" fill="#f6c9d3" />
        <ellipse cx="28" cy="26" rx="8" ry="4" fill="#fce3e8" opacity="0.65" />
        <circle cx="25" cy="33" r="2.6" fill="#172b40" />
        <circle cx="39" cy="33" r="2.6" fill="#172b40" />
        <circle cx="24.2" cy="32.1" r="0.8" fill="#ffffff" />
        <circle cx="38.2" cy="32.1" r="0.8" fill="#ffffff" />
        <circle cx="20.5" cy="37" r="2.6" fill="#f7b7c8" />
        <circle cx="43.5" cy="37" r="2.6" fill="#f7b7c8" />
        <path d="M28.5 38.5c2 1.8 5 1.8 7 0" stroke="#172b40" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

// Two steps: the address gets a six-digit code, then the code signs the device in. The code is never
// logged or stored outside the request.
export function SignIn() {
  const t = useT();
  const { requestCode, verifyCode } = useAccount();
  const router = useRouter();
  const id = useId();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  // Focus moves only after the visitor changes step, not when the form first appears.
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    (step === "code" ? codeRef : emailRef).current?.focus();
  }, [step]);

  const sendCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const address = email.trim();
    setBusy(true);
    setNotice(null);
    requestCode(address).then((r) => {
      setBusy(false);
      if (r.ok) {
        moved.current = true;
        setEmail(address);
        setCode("");
        setStep("code");
      } else {
        setNotice(failureKey(r, "email"));
      }
    });
  };

  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    verifyCode(email, code.trim()).then((r) => {
      setBusy(false);
      if (!r.ok) {
        setNotice(failureKey(r, "code"));
        return;
      }
      // A gated page sent the visitor here; go back to it (invite fragment included).
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      if (next) router.replace(next);
    });
  };

  const changeEmail = () => {
    moved.current = true;
    setStep("email");
    setCode("");
    setNotice(null);
  };

  return (
    <div className="sign-in">
      <div className={styles.stepRow}>
        <div className={styles.stepTrack} aria-hidden="true">
          <span className={`${styles.stepBar} ${styles.stepBarActive}`} />
          <span className={`${styles.stepBar} ${step === "code" ? styles.stepBarActive : ""}`} />
        </div>
        <p className={styles.step}>
          {step === "email" ? t("account.signIn.step1") : t("account.signIn.step2")}
        </p>
      </div>
      <p className={styles.processing}>{t("account.signIn.processing")}</p>
      {step === "email" ? (
        <form onSubmit={sendCode}>
          <div className="field">
            <label className="field-label" htmlFor={`${id}-email`}>
              {t("account.signIn.emailLabel")}
            </label>
            <input
              ref={emailRef}
              id={`${id}-email`}
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              <Mail size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("account.signIn.sendCode")}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={verify}>
          <div className="field">
            <label className="field-label" htmlFor={`${id}-code`}>
              {t("account.signIn.codeLabel")}
            </label>
            <input
              ref={codeRef}
              id={`${id}-code`}
              className={`input ${styles.otpInput}`}
              type="text"
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              <LogIn size={18} strokeWidth={1.75} aria-hidden="true" />
              {busy
                ? t("account.signIn.verifying")
                : t("account.signIn.verify")}
            </button>
            <button
              type="button"
              className="button button-ghost"
              disabled={busy}
              onClick={changeEmail}
            >
              {t("account.signIn.changeEmail")}
            </button>
          </div>
        </form>
      )}
      <p className="hint" aria-live="polite">
        {notice
          ? t(notice)
          : step === "code"
            ? t("account.signIn.codeSent", { email })
            : ""}
      </p>
    </div>
  );
}
