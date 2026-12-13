"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { phraseText, prerenderedFor, VOICE_ATTRIBUTION } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { useSession } from "../ProfileProvider";
import { LANGUAGES } from "../settings/LanguageSection";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// Ayu says what Sva is, the language is picked on the same screen, and Start is the only big button.
// Ayu's voice is pre-rendered audio, played only on a tap; the caption is the same text, always shown.
export function WelcomeStep({ onNext, ...props }: StepProps & { onNext: () => void }) {
  const { t, locale, setOverrideLocale } = useI18n();
  const session = useSession();
  const [state, setState] = useState<PlayerState>("idle");
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        lookup: prerenderedFor,
        onState: (s) => setState(s),
      }),
  );
  // Leaving the step, a language change or a profile switch silences Ayu.
  useEffect(() => () => player.stop(), [player, session.id, locale]);

  const text = phraseText("welcome", locale);
  const busy = state === "loading" || state === "playing";
  return (
    <StepShell
      {...props}
      step={0}
      ayu={state === "playing" ? "speaking" : state === "loading" ? "thinking" : "happy"}
      primary={{ label: t("onboarding.start"), onClick: onNext }}
    >
      <p className={`ayu-caption ${styles.line}`} lang={locale}>
        {text}
      </p>
      {busy ? (
        <button type="button" className={styles.listen} onClick={() => player.stop()}>
          <Square size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("onboarding.welcome.stop")}
        </button>
      ) : (
        <button type="button" className={styles.listen} onClick={() => void player.speak(text, locale, session.signal)}>
          <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("onboarding.welcome.play")}
        </button>
      )}
      {state !== "idle" && prerenderedFor(text, locale) !== null && <p className="hint">{VOICE_ATTRIBUTION}</p>}
      <fieldset className={`field ${styles.choices} ${styles.langs}`}>
        <legend className="field-label">{t("onboarding.language.q")}</legend>
        {LANGUAGES.map((l) => (
          <label key={l.code} className={`choice ${styles.lang}`} lang={l.lang}>
            <input type="radio" name="onboarding-language" value={l.code} checked={locale === l.code} onChange={() => setOverrideLocale(l.code)} />
            <span>{l.label}</span>
          </label>
        ))}
      </fieldset>
      <p className={`hint ${styles.note}`}>{t("onboarding.welcome.note")}</p>
    </StepShell>
  );
}
