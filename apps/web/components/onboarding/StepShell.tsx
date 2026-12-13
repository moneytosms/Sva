"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/lib/i18n/context";
import { AyuAvatar, type AyuState } from "../ayu/AyuAvatar";
import { STEPS } from "./flow";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

export type Primary = { label: string; onClick: () => void; disabled?: boolean };

// Frame shared by the steps: slim progress bar, Ayu, one question, the step's controls, then Back beside the
// one big primary button. A step that shows its primary inside its own controls passes no primary here.
export function StepShell({
  step,
  ayu = "happy",
  question,
  children,
  onBack,
  primary,
  skipLabel,
  onSkip,
}: StepProps & {
  step: number;
  ayu?: AyuState;
  question?: string;
  children: React.ReactNode;
  primary?: Primary;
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
      {(onBack || primary) && (
        <div className={styles.nav}>
          {onBack && (
            <button type="button" className="button" onClick={onBack}>
              {t("onboarding.back")}
            </button>
          )}
          {primary && (
            <button type="button" className="button button-primary" disabled={primary.disabled} onClick={primary.onClick}>
              {primary.label}
            </button>
          )}
        </div>
      )}
      {skipLabel && onSkip && (
        <button type="button" className={styles.skip} onClick={onSkip}>
          {skipLabel}
        </button>
      )}
    </section>
  );
}
