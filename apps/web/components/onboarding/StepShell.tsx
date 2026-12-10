"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/lib/i18n/context";
import { AyuAvatar, type AyuState } from "../ayu/AyuAvatar";
import { STEPS } from "./flow";
import styles from "./onboarding.module.css";

// Frame shared by the five steps: slim progress bar, Ayu, one question, the step's controls, Back / Next, Skip.
export function StepShell({
  step,
  ayu = "happy",
  question,
  children,
  onBack,
  onNext,
  nextLabel,
  nextDisabled,
  nextQuiet,
  skipLabel,
  onSkip,
}: {
  step: number;
  ayu?: AyuState;
  question?: string;
  children: React.ReactNode;
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  nextDisabled?: boolean;
  // A plain Next when the step's own primary action should stand out.
  nextQuiet?: boolean;
  skipLabel: string;
  onSkip: () => void;
}) {
  const t = useT();
  const head = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // Move focus to the new question so keyboard and screen reader users land on it. Not on first paint.
  useEffect(() => {
    if (!first.current) head.current?.focus();
    first.current = false;
  }, [step]);
  const progress = t("onboarding.progress", { at: step + 1, of: STEPS.length });
  return (
    <section className="card glass" aria-label={progress}>
      <div className={styles.progress} role="progressbar" aria-label={progress} aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <div className={styles.ayu}>
        <AyuAvatar state={ayu} size={step === 0 ? 112 : 80} label={t("settings.onboarding.avatarLabel")} />
      </div>
      {question && (
        <h2 className={styles.question} ref={head} tabIndex={-1}>
          {question}
        </h2>
      )}
      {children}
      <div className={styles.nav}>
        {onBack && (
          <button type="button" className="button" onClick={onBack}>
            {t("onboarding.back")}
          </button>
        )}
        <button type="button" className={nextQuiet ? "button" : "button button-primary"} disabled={nextDisabled} onClick={onNext}>
          {nextLabel}
        </button>
      </div>
      <button type="button" className={styles.skip} onClick={onSkip}>
        {skipLabel}
      </button>
    </section>
  );
}
