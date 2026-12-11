"use client";

import { useEffect, useRef, useState } from "react";
import { answer, loadRecords } from "@/lib/ayu/answer";
import { askAyu } from "@/lib/ayu/ask";
import { useI18n } from "@/lib/i18n/context";
import { useProfiles, useSession } from "../ProfileProvider";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

const TRY_MS = 20_000;

// One safe starter question, answered by the same path as Ask Ayu. Tapping it is optional; Today is always one tap away.
export function TryAyuStep({ onSignIn, ...props }: StepProps & { onSignIn: () => void }) {
  const { t, locale } = useI18n();
  const { active, plans, doses, consultations } = useProfiles();
  const session = useSession();
  const [step, setStep] = useState<{ kind: "idle" | "thinking" | "failed" } | { kind: "done"; caption: string }>({ kind: "idle" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const ask = async () => {
    if (!active || !plans || !doses) return setStep({ kind: "failed" });
    const question = t("ayuHelp.q.today");
    setStep({ kind: "thinking" });
    const signal = AbortSignal.any([session.signal, AbortSignal.timeout(TRY_MS)]);
    try {
      const asked = await askAyu(question, locale, session.id, signal, { fetch: (...a) => fetch(...a) });
      if (asked.kind !== "result") throw new Error("no answer");
      const records = await loadRecords(active.id, plans, doses, consultations);
      const a = answer(asked.result, records, active.displayName, new Date(), active.timezone, locale, question);
      if (!("caption" in a)) throw new Error("no caption");
      if (alive.current && !signal.aborted) setStep({ kind: "done", caption: a.caption });
    } catch {
      if (alive.current) setStep({ kind: "failed" });
    }
  };

  return (
    <StepShell
      {...props}
      step={4}
      ayu={step.kind === "thinking" ? "thinking" : step.kind === "done" ? "happy" : "idle"}
      question={t("onboarding.try.q")}
      nextLabel={t("onboarding.try.go")}
    >
      {step.kind === "done" ? (
        <p className={`ayu-caption ${styles.line}`} lang={locale}>
          {step.caption}
        </p>
      ) : (
        <button type="button" className={`button ${styles.big}`} disabled={step.kind === "thinking"} onClick={() => void ask()}>
          {step.kind === "thinking" ? t("onboarding.try.thinking") : t("ayuHelp.q.today")}
        </button>
      )}
      <button type="button" className={styles.skip} onClick={onSignIn}>
        {t("onboarding.signIn")}
      </button>
      {step.kind === "failed" && (
        <p className={`${styles.status} hint`} role="status">
          {t("onboarding.try.failed")}
        </p>
      )}
    </StepShell>
  );
}
