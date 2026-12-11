"use client";

import { useI18n } from "@/lib/i18n/context";
import { type Draft, validateName } from "./flow";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// One name box. A first-run profile locks once saved; setting up again keeps the box editable and renames the owner.
export function ProfileStep({
  draft,
  saving,
  error,
  locked,
  onName,
  ...props
}: StepProps & { draft: Draft; saving: boolean; error: string | null; locked: boolean; onName: (n: string) => void }) {
  const { t } = useI18n();
  return (
    <StepShell {...props} step={2} question={t("onboarding.name.q")} nextLabel={t("onboarding.next")} nextDisabled={!validateName(draft).ok || saving}>
      <label className={`field ${styles.name}`}>
        <span className="field-label">{t("onboarding.who.name")}</span>
        <input className="input" type="text" autoComplete="off" maxLength={60} value={draft.name} disabled={locked || saving} onChange={(e) => onName(e.target.value)} />
      </label>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </StepShell>
  );
}
