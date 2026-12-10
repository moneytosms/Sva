"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import {
  cloudAvailable,
  cloudProviderName,
  readCloudPlayback,
  readCloudSpeech,
  readSarvamKey,
  SARVAM_KEY_MAX,
  userKeysAllowed,
  writeCloudPlayback,
  writeCloudSpeech,
  writeSarvamKey,
} from "@/lib/voice/cloudSpeech";

// Shown only when the server reports a cloud provider. Turning a switch on is the separate
// external-processing consent for that feature; the recorder and speech read it per request.
export function CloudSpeechSection() {
  const t = useT();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [on, setOn] = useState(() => readCloudSpeech());
  const [playback, setPlayback] = useState(() => readCloudPlayback());
  const [key, setKey] = useState(() => readSarvamKey());
  const [keyError, setKeyError] = useState("");

  useEffect(() => {
    const ctl = new AbortController();
    void cloudAvailable(fetch, ctl.signal).then((ok) => {
      if (!ctl.signal.aborted) setAllowed(ok);
    });
    return () => ctl.abort();
  }, []);

  if (allowed === null) return null;
  const name = cloudProviderName();
  // Without a provider the section stays hidden, as before the capability carried one.
  if (!allowed || name === null) return null;
  const provider = t(name === "azure" ? "cloudSpeech.provider.azure" : "cloudSpeech.provider.sarvam");

  const saveKey = (next: string) => {
    if (!writeSarvamKey(next)) {
      setKeyError(t("cloudSpeech.key.error", { max: SARVAM_KEY_MAX }));
      return;
    }
    setKey(next);
    setKeyError("");
  };

  return (
    <div className="card glass">
      <h2 className="section-title">{t("cloudSpeech.title", { provider })}</h2>
      <p className="row-meta">{t("cloudSpeech.place", { provider })}</p>
      <label className="switch-row">
        <span>
          <span className="row-title">{t("cloudSpeech.record.title", { provider })}</span>
          <span className="row-meta">{t("cloudSpeech.record.body", { provider })}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={on}
          onChange={(e) => {
            writeCloudSpeech(e.target.checked);
            setOn(e.target.checked);
          }}
        />
      </label>
      <label className="switch-row">
        <span>
          <span className="row-title">{t("cloudSpeech.play.title", { provider })}</span>
          <span className="row-meta">{t("cloudSpeech.play.body", { provider })}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={playback}
          onChange={(e) => {
            writeCloudPlayback(e.target.checked);
            setPlayback(e.target.checked);
          }}
        />
      </label>
      {userKeysAllowed() && (
        <div className="field">
          <label className="field-label" htmlFor="sarvam-key">
            {t("cloudSpeech.key.label")}
          </label>
          <span className="inline">
            <input
              id="sarvam-key"
              className="input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              aria-invalid={keyError ? true : undefined}
              aria-describedby="sarvam-key-note"
              onChange={(e) => saveKey(e.target.value)}
            />
            <button type="button" className="button" onClick={() => saveKey("")} disabled={key === ""}>
              {t("cloudSpeech.key.clear")}
            </button>
          </span>
          <p id="sarvam-key-note" className="row-meta">
            {t("cloudSpeech.key.note")}
          </p>
          {keyError && (
            <p className="hint" role="alert">
              {keyError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
