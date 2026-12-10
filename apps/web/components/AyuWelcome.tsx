"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { type PlayerState, SpeechPlayer, type Voice } from "@/lib/voice/player";
import { MMS_ATTRIBUTION, prerendered, WELCOME } from "@/lib/voice/welcome";
import { AyuAvatar } from "./ayu/AyuAvatar";
import { useProfiles, useSession } from "./ProfileProvider";

const STATUS: Partial<Record<PlayerState, MessageKey>> = {
  loading: "receipt.read.loading",
  playing: "settings.welcome.speaking",
};

export function AyuWelcome() {
  const t = useT();
  const { active } = useProfiles();
  const session = useSession();
  const locale = active?.locale ?? "en-IN";
  const welcome = WELCOME[locale];
  const [state, setState] = useState<PlayerState>("idle");
  const [message, setMessage] = useState("");
  const [voice, setVoice] = useState<Voice | null>(null);
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        lookup: prerendered,
        onVoice: setVoice,
        onState: (s, m) => {
          setState(s);
          setMessage(m ?? "");
        },
      }),
  );

  // Profile switch, language change or leaving the page stops speech and drops late audio.
  useEffect(
    () => () => {
      player.stop();
      setVoice(null);
    },
    [player, session.id, locale],
  );

  const busy = state === "loading" || state === "playing";
  const natural = voice ? voice === "prerendered" : prerendered(welcome.text, locale) !== null;
  const statusKey = STATUS[state];
  return (
    <section className="section" aria-labelledby="ayu-heading">
      <div className="record-head">
        <AyuAvatar state={state === "playing" ? "speaking" : state === "loading" ? "thinking" : "idle"} size={72} />
        <h2 id="ayu-heading" className="section-heading">
          Ayu
        </h2>
      </div>
      <p className="ayu-caption" lang={welcome.lang}>
        {welcome.text}
      </p>
      <p className="hint">{natural ? MMS_ATTRIBUTION : t("settings.welcome.espeak")}</p>
      <div className="actions">
        {busy ? (
          <button type="button" className="button" onClick={() => player.stop()}>
            {t("receipt.read.stop")}
          </button>
        ) : state === "blocked" ? (
          <button type="button" className="button button-primary" onClick={() => void player.resume()}>
            {t("receipt.read.play")}
          </button>
        ) : (
          <button
            type="button"
            className="button button-primary"
            onClick={() => void player.speak(welcome.text, locale, session.signal)}
          >
            {t("settings.welcome.play")}
          </button>
        )}
      </div>
      <p className="hint" role="status" aria-live="polite">
        {message || (statusKey ? t(statusKey) : "")}
      </p>
    </section>
  );
}
