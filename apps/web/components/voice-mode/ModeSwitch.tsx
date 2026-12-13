"use client";

import { useT } from "@/lib/i18n/context";
import styles from "./ModeSwitch.module.css";

// The App | Voice split: one control, drawn in the shell header and again on the live screen.
export function ModeSwitch({ mode, onSelect, disabled = false, appLabel, className = "" }: {
  mode: "app" | "voice";
  onSelect: (next: "app" | "voice") => void;
  disabled?: boolean;
  appLabel?: string;
  className?: string;
}) {
  const t = useT();
  return (
    <div className={`${styles.switch} ${className}`} data-mode={mode} role="group" aria-label={t("voiceMode.switch")}>
      <span className={styles.thumb} aria-hidden="true" />
      <button type="button" aria-pressed={mode === "app"} aria-label={appLabel} onClick={() => mode !== "app" && onSelect("app")}>
        {t("voiceMode.app")}
      </button>
      <button
        type="button"
        aria-pressed={mode === "voice"}
        disabled={disabled}
        onClick={(event) => {
          event.currentTarget.focus();
          if (mode !== "voice") onSelect("voice");
        }}
      >
        {t("voiceMode.voice")}
      </button>
    </div>
  );
}
