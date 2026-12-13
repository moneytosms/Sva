"use client";

import { Mic } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { probeMicrophone } from "./flow";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// The browser asks for the microphone only after the Allow button is tapped, never on arrival. Once the
// browser has answered, the one big button becomes Go to Today; typing instead is always one tap away.
export function MicExplainerStep({ onDone, ...props }: StepProps & { onDone: () => void }) {
  const { t } = useI18n();
  const [mic, setMic] = useState<"idle" | "asking" | "ready" | "blocked">("idle");
  const allow = async () => {
    setMic("asking");
    setMic((await probeMicrophone(navigator.mediaDevices)) ? "ready" : "blocked");
  };
  const answered = mic === "ready" || mic === "blocked";
  return (
    <StepShell {...props} step={2} ayu={mic === "ready" ? "listening" : "happy"} question={t("onboarding.mic.q")}>
      <p className={styles.line}>{t("onboarding.mic.privacy")}</p>
      {answered ? (
        <button type="button" className={`button button-primary ${styles.big}`} onClick={onDone}>
          {t("onboarding.done")}
        </button>
      ) : (
        <button type="button" className={`button button-primary ${styles.big}`} disabled={mic === "asking"} onClick={() => void allow()}>
          <Mic size={20} strokeWidth={1.75} aria-hidden="true" />
          {t("onboarding.mic.allow")}
        </button>
      )}
      <p className={`${styles.status} hint`} role="status" aria-live="polite">
        {mic === "ready" ? t("onboarding.mic.allowed") : mic === "blocked" ? t("onboarding.mic.blocked") : ""}
      </p>
      {!answered && (
        <button type="button" className={styles.skip} onClick={onDone}>
          {t("onboarding.mic.skip")}
        </button>
      )}
    </StepShell>
  );
}
