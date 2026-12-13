"use client";

import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { type Draft, validateName } from "./flow";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// How to start. On a first run the sample data is the one big button, so a judge or a curious relative lands on
// a Today with something to try; the person's own name is the quieter second way. Setting up again from Settings
// (`rename`) shows only the name box, which renames the owner.
export function StartStep({
  draft,
  rename,
  busy,
  error,
  onName,
  onDemo,
  onOwn,
  onNext,
  ...props
}: StepProps & {
  draft: Draft;
  rename: boolean;
  busy: "demo" | "own" | null;
  error: string | null;
  onName: (n: string) => void;
  onDemo: () => void;
  onOwn: () => void;
  onNext: () => void;
}) {
  const { t } = useI18n();
  const nameOk = validateName(draft).ok;
  const alert = error && (
    <p className="notice" role="alert">
      {error}
    </p>
  );

  // Back from the microphone step after this run already set up a profile: nothing left to choose here.
  if (draft.started)
    return (
      <StepShell {...props} step={1} question={t("onboarding.start.ready")} primary={{ label: t("onboarding.next"), onClick: onNext }}>
        {null}
      </StepShell>
    );

  const nameBox = (
    <label className={`field ${styles.name}`}>
      <span className="field-label">{t("onboarding.who.name")}</span>
      <input className="input" type="text" autoComplete="off" maxLength={60} value={draft.name} disabled={busy !== null} onChange={(e) => onName(e.target.value)} />
    </label>
  );

  if (rename)
    return (
      <StepShell {...props} step={1} question={t("onboarding.name.q")} primary={{ label: t("onboarding.next"), onClick: onOwn, disabled: !nameOk || busy !== null }}>
        {nameBox}
        {alert}
      </StepShell>
    );

  return (
    <StepShell {...props} step={1} question={t("onboarding.start.q")}>
      <button type="button" className={`button button-primary ${styles.big}`} disabled={busy !== null} onClick={onDemo}>
        <Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />
        {busy === "demo" ? t("onboarding.start.demoBusy") : t("onboarding.start.demo")}
      </button>
      <p className={`hint ${styles.note}`}>{t("onboarding.start.demoHint")}</p>
      <p className={styles.or}>{t("onboarding.start.own")}</p>
      {nameBox}
      <button type="button" className={`button ${styles.wide}`} disabled={!nameOk || busy !== null} onClick={onOwn}>
        {t("onboarding.start.ownGo")}
      </button>
      {alert}
    </StepShell>
  );
}
