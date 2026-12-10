"use client";

import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { type Draft, type Who, validateWho } from "./flow";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

const OPTIONS: [Who, MessageKey][] = [
  ["self", "onboarding.who.self"],
  ["parent", "onboarding.who.parent"],
  ["other", "onboarding.who.other"],
];

// Three big choices, none picked. The name box appears once one is chosen. Once the profile is saved the answers lock.
export function ProfileStep({
  draft,
  saving,
  error,
  onWho,
  onName,
  ...props
}: StepProps & { draft: Draft; saving: boolean; error: string | null; onWho: (w: Who) => void; onName: (n: string) => void }) {
  const { t } = useI18n();
  const locked = draft.createdId !== null || saving;
  return (
    <StepShell {...props} step={2} question={t("onboarding.who.q")} nextLabel={t("onboarding.next")} nextDisabled={!validateWho(draft).ok || saving}>
      <fieldset className={`field ${styles.choices}`} aria-label={t("onboarding.who.q")} disabled={locked}>
        {OPTIONS.map(([who, key]) => (
          <label key={who} className={`choice ${styles.big}`}>
            <input type="radio" name="onboarding-who" value={who} checked={draft.who === who} onChange={() => onWho(who)} />
            <span>{t(key)}</span>
          </label>
        ))}
      </fieldset>
      {draft.who && (
        <label className={`field ${styles.name}`}>
          <span className="field-label">{t("onboarding.who.name")}</span>
          <input className="input" type="text" autoComplete="off" maxLength={60} value={draft.name} disabled={locked} onChange={(e) => onName(e.target.value)} />
        </label>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </StepShell>
  );
}
