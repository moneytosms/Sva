"use client";

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import { StaleSessionError } from "@/lib/session/session";
import { showcase } from "@/lib/showcase/data";
import { isShowcaseEnabled } from "@/lib/showcase/flag";
import styles from "./ShowcaseSection.module.css";

export function ShowcaseSection() {
  return isShowcaseEnabled() ? <ShowcaseControls /> : null;
}

type Step = "idle" | "confirm" | "loading" | "interrupted" | "failed" | "ready";

function ShowcaseControls() {
  const t = useT();
  const heading = useId();
  const confirmation = useRef<HTMLButtonElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const { status, session } = useProfiles();
  const account = useAccount();
  const [step, setStep] = useState<Step>("idle");
  const eligible = account.status === "signed_in" && account.user?.email === showcase.profiles.ammachi.email;
  const canLoad = eligible && status === "ready";

  useEffect(() => {
    if (step === "confirm") confirmation.current?.focus();
  }, [step]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!eligible) request.current?.abort();
  }, [eligible]);

  async function load() {
    if (!account.user || !canLoad || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const starting = session.current();
    setStep("loading");
    try {
      const { loadShowcaseOnDevice } = await import("@/lib/showcase/seed");
      await loadShowcaseOnDevice(account.user, session, starting, controller.signal);
      if (controller.signal.aborted) return;
      setStep("ready");
      // Recreate the app's provider from the committed profile directory and active id.
      window.location.assign(new URL("/", window.location.href));
    } catch (error) {
      if (mounted.current) {
        setStep(controller.signal.aborted ? "idle" : error instanceof StaleSessionError ? "interrupted" : "failed");
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  function dismiss() {
    setStep("idle");
    requestAnimationFrame(() => launch.current?.focus());
  }

  return (
    <section className={styles.section} aria-labelledby={heading}>
      <div className={styles.header}>
        <span className={styles.mark} aria-hidden="true"><FlaskConical size={22} strokeWidth={1.8} /></span>
        <div>
          <h2 id={heading}>{t("showcase.title")}</h2>
          <p>{t("showcase.description")}</p>
        </div>
      </div>

      {account.status === "loading" && <p role="status">{t("showcase.checkingAccount")}</p>}
      {account.status !== "loading" && !eligible && (
        <div className={styles.account}>
          <p>{t("showcase.useRehearsalAccount", { email: showcase.profiles.ammachi.email })}</p>
          <Link href="/settings/account">{t("showcase.openAccount")}</Link>
        </div>
      )}

      {eligible && (
        <>
          {step === "confirm" ? (
            <div className={styles.confirmation}>
              <p>{t("showcase.confirmation")}</p>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} ref={confirmation} onClick={() => void load()}>
                  {t("showcase.confirm")}
                </button>
                <button type="button" className={styles.secondary} onClick={dismiss}>{t("showcase.cancel")}</button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={styles.primary}
              disabled={!canLoad || step === "loading" || step === "ready"}
              onClick={() => setStep("confirm")}
              ref={launch}
            >
              {step === "loading" ? t("showcase.loadingButton") : t("showcase.load")}
            </button>
          )}
        </>
      )}

      <div className={styles.status} role="status" aria-atomic="true">
        {step === "loading" && <p>{t("showcase.loadingStatus")}</p>}
        {step === "ready" && <p>{t("showcase.ready")}</p>}
        {step === "failed" && <p>{t("showcase.failed")}</p>}
        {step === "interrupted" && <p>{t("showcase.interrupted")}</p>}
        {eligible && status === "unavailable" && <p>{t("showcase.storageUnavailable")}</p>}
      </div>
    </section>
  );
}
