"use client";

import { useT } from "@/lib/i18n/context";
import { END_SILENCE_CHOICES, useVoiceSettings } from "@/lib/voice/settings";

const LABELS = { 700: "voice.endSilence.quick", 900: "voice.endSilence.normal", 1300: "voice.endSilence.slow" } as const;

export function VoiceSection() {
  const t = useT();
  const { settings, loaded, saved, update } = useVoiceSettings();
  if (!loaded) return null;
  return (
    <section className="card glass" aria-labelledby="voice-settings-heading">
      <h2 id="voice-settings-heading" className="section-heading">
        {t("voice.settings.heading")}
      </h2>
      <label className="switch-row">
        <span>
          <span className="row-title">{t("voice.bargeIn.label")}</span>
          <span className="row-meta">{t("voice.bargeIn.note")}</span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={settings.bargeIn} onChange={(e) => update({ bargeIn: e.target.checked })} />
      </label>
      <fieldset className="field">
        <legend className="field-label">{t("voice.endSilence.legend")}</legend>
        {END_SILENCE_CHOICES.map((ms) => (
          <label key={ms} className="choice">
            <input type="radio" name="end-silence" value={ms} checked={settings.endSilenceMs === ms} onChange={() => update({ endSilenceMs: ms })} />
            <span>{t(LABELS[ms])}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint" role="status">
        {saved ? t("voice.settings.saved") : ""}
      </p>
    </section>
  );
}
