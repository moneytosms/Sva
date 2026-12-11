"use client";

import { Mic } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { probeMicrophone } from "./flow";
import { StepShell } from "./StepShell";
import type { StepProps } from "./types";
import styles from "./onboarding.module.css";

// The browser asks for the microphone only after this button is tapped, never on arrival.
export function MicExplainerStep(props: StepProps) {
  const { t } = useI18n();
  const [mic, setMic] = useState<"idle" | "asking" | "ready" | "blocked">("idle");
  const allow = async () => {
    setMic("asking");
    setMic((await probeMicrophone(navigator.mediaDevices)) ? "ready" : "blocked");
  };
  return (
    <StepShell {...props} step={3} ayu={mic === "ready" ? "listening" : "happy"} question={t("onboarding.mic.q")} nextQuiet={mic !== "ready"} nextLabel={mic === "ready" ? t("onboarding.next") : t("onboarding.mic.skip")}>
      <p className={styles.line}>{t("onboarding.mic.privacy")}</p>
      <button type="button" className={`button button-primary ${styles.big}`} disabled={mic === "asking" || mic === "ready"} onClick={() => void allow()}>
        <Mic size={20} strokeWidth={1.75} aria-hidden="true" />
        {t("onboarding.mic.allow")}
      </button>
      <p className={`${styles.status} hint`} role="status" aria-live="polite">
        {mic === "ready" ? t("onboarding.mic.allowed") : mic === "blocked" ? t("onboarding.mic.blocked") : ""}
      </p>
    </StepShell>
  );
}
