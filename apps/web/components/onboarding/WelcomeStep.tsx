"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { phraseText, prerenderedFor, VOICE_ATTRIBUTION } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { useSession } from "../ProfileProvider";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// Ayu's welcome is pre-rendered audio, played only on a tap. The caption is the same text, always shown.
export function WelcomeStep(props: StepProps) {
  const { t, locale } = useI18n();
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
    <StepShell {...props} step={0} ayu={state === "playing" ? "speaking" : state === "loading" ? "thinking" : "happy"} nextLabel={t("onboarding.start")}>
      <p className={`ayu-caption ${styles.line}`} lang={locale}>
        {text}
      </p>
      {busy ? (
        <button type="button" className={`button ${styles.big}`} onClick={() => player.stop()}>
          <Square size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("onboarding.welcome.stop")}
        </button>
      ) : (
        <button type="button" className={`button ${styles.big}`} onClick={() => void player.speak(text, locale, session.signal)}>
          <Volume2 size={20} strokeWidth={1.75} aria-hidden="true" />
          {t("onboarding.welcome.play")}
        </button>
      )}
      {state !== "idle" && prerenderedFor(text, locale) !== null && <p className="hint">{VOICE_ATTRIBUTION}</p>}
    </StepShell>
  );
}
