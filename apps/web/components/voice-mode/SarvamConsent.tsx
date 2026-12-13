"use client";

import { useT } from "@/lib/i18n/context";
import styles from "./VoiceMode.module.css";

export function SarvamConsent({ onUse, onLater }: { onUse: () => void; onLater: () => void }) {
  const t = useT();
  return (
    <div className={styles.offer}>
      <section className="card glass-strong stack" aria-labelledby="voice-sarvam-title">
        <h2 id="voice-sarvam-title" className="section-heading">{t("voiceMode.sarvam.title")}</h2>
        <p>{t("voiceMode.sarvam.body")}</p>
        <button type="button" className="button button-primary button-large" onClick={onUse}>{t("voiceMode.sarvam.use")}</button>
        <button type="button" className="button button-ghost" onClick={onLater}>{t("voiceMode.sarvam.later")}</button>
      </section>
    </div>
  );
}
