"use client";

import { LogOut, ShieldCheck, Trash2, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/shell/AppShell";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import styles from "./Account.module.css";
import { AyuMark, failureKey, type MessageKey, SignIn } from "./SignIn";

// The account page body. Signing in is optional: signed out, this is only the sign-in form, and the
// app behaves the same either way. Deleting the server account is a second, explicit step, and it
// never touches the health records kept on this device.
export function AccountSection({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useT();
  const { status, user, error, signOut, deleteAccount } = useAccount();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useReturnFocus(confirming, startRef);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  // The heading stays mounted across signed-in and signed-out, so focus lands on it after either change.
  const doSignOut = () => {
    setBusy(true);
    setNotice(null);
    signOut().then(() => {
      setBusy(false);
      headingRef.current?.focus();
    });
  };

  const doDelete = () => {
    setBusy(true);
    setNotice(null);
    deleteAccount().then((r) => {
      setBusy(false);
      if (r.ok) {
        setConfirming(false);
        setNotice("account.delete.done");
        headingRef.current?.focus();
      } else if (r.status !== 401) {
        setNotice(failureKey(r, "delete"));
      }
    });
  };

  const header = embedded ? (
    <h2 ref={headingRef} tabIndex={-1} className="section-heading">
      {t("account.heading")}
    </h2>
  ) : (
    <PageHeader title={t("account.heading")} headingRef={headingRef} />
  );

  // One status element for every branch and every notice. It sits in the same place in each
  // branch, so screen readers keep it and announce changes instead of a new region appearing.
  const live = (
    <p
      className={notice ? "notice" : styles.liveIdle}
      role="status"
      aria-live="polite"
    >
      {notice ? t(notice) : null}
    </p>
  );

  let body: ReactNode;
  if (status === "loading") {
    body = <p className="hint">{t("account.loading")}</p>;
  } else if (status === "signed_out" || !user) {
    const signedOutContent = (
      <>
        {error ? (
          <p className="notice" role="alert">
            {t(failureKey(error, "email"))}
          </p>
        ) : null}
        <SignIn />
      </>
    );
    body = embedded ? (
      signedOutContent
    ) : (
      <div className={styles.shell}>
        <div className={styles.banner}>
          <div className={styles.bannerCopy}>
            <p className={styles.wordmark}>
              sva<span className={styles.wordmarkDot} aria-hidden="true">.</span>
            </p>
            <p className={styles.bannerSubtitle}>{t("account.signIn.subtitle")}</p>
          </div>
          <AyuMark />
        </div>
        <div className={styles.cardBody}>{signedOutContent}</div>
      </div>
    );
  } else {
    const signedInContent = (
      <>
        <p className={styles.who}>
          <UserRoundCheck size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("account.signedIn.asEmail", { email: user.email })}</span>
          {user.role === "admin" ? (
            <span className="chip">{t("account.signedIn.admin")}</span>
          ) : null}
        </p>
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={doSignOut}
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
            {busy
              ? t("account.signedIn.signingOut")
              : t("account.signedIn.signOut")}
          </button>
          {user.role === "admin" ? (
            <Link href="/admin" className="button button-ghost">
              <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("account.signedIn.adminConsole")}
            </Link>
          ) : null}
        </div>
      </>
    );
    body = (
      <>
        {embedded ? (
          signedInContent
        ) : (
          <div className={styles.shell}>
            <div className={styles.cardBody}>{signedInContent}</div>
          </div>
        )}
        <div className={`delete-action ${styles.danger}`}>
          <div className="actions">
            <button
              ref={startRef}
              type="button"
              className={`button button-ghost ${styles.deleteStart}`}
              disabled={busy}
              aria-expanded={confirming}
              onClick={() => {
                setNotice(null);
                setConfirming(true);
              }}
            >
              <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("account.delete.start")}
            </button>
          </div>
          {confirming ? (
            <div
              className="delete-preview"
              role="group"
              aria-label={t("account.delete.start")}
            >
              <p>{t("account.delete.copy")}</p>
              <div className="actions">
                <button
                  ref={cancelRef}
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                >
                  {t("account.delete.cancel")}
                </button>
                <button
                  type="button"
                  className="button button-danger"
                  disabled={busy}
                  onClick={doDelete}
                >
                  {busy
                    ? t("account.delete.deleting")
                    : t("account.delete.confirm")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </>
    );
  }

  return (
    <div className={embedded ? undefined : styles.column}>
      {header}
      {live}
      {body}
    </div>
  );
}
