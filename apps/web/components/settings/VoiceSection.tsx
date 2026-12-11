"use client";

import { Switch } from "@/components/ui/Switch";
import { useT } from "@/lib/i18n/context";
import { END_SILENCE_CHOICES, useVoiceSettings } from "@/lib/voice/settings";

const LABELS = { 700: "voice.endSilence.quick", 900: "voice.endSilence.normal", 1300: "voice.endSilence.slow" } as const;

export function VoiceSection() {
  const t = useT();
  const { settings, loaded, saved, update } = useVoiceSettings();
  if (!loaded) return null;
  return (
    <section aria-labelledby="voice-settings-heading">
      <h2 id="voice-settings-heading" className="section-heading">
        {t("voice.settings.heading")}
      </h2>
      <Switch isSelected={settings.bargeIn} onChange={(on) => update({ bargeIn: on })}>
        <span>
          <span className="row-title">{t("voice.bargeIn.label")}</span>
          <span className="row-meta">{t("voice.bargeIn.note")}</span>
        </span>
      </Switch>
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
