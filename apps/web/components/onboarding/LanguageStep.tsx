"use client";

import { useI18n } from "@/lib/i18n/context";
import { LANGUAGES } from "../settings/LanguageSection";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// Each language is written in its own script. Choosing one switches the screen at once.
export function LanguageStep(props: StepProps) {
  const { t, locale, setOverrideLocale } = useI18n();
  return (
    <StepShell {...props} step={1} question={t("onboarding.language.q")} nextLabel={t("onboarding.next")}>
      <fieldset className={`field ${styles.choices}`} aria-label={t("onboarding.language.q")}>
        {LANGUAGES.map((l) => (
          <label key={l.code} className={`choice ${styles.big}`} lang={l.lang}>
            <input type="radio" name="onboarding-language" value={l.code} checked={locale === l.code} onChange={() => setOverrideLocale(l.code)} />
            <span>{l.label}</span>
          </label>
        ))}
      </fieldset>
    </StepShell>
  );
}
