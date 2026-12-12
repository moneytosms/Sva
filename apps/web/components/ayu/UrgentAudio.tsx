"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { phraseText, prerenderedFor, VOICE_ATTRIBUTION } from "@/lib/voice/phrases";
import { type PlayerDeps, type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { useSession } from "../ProfileProvider";

const PRERENDERED_PREFIX = "/audio/phrases/";
type UrgentPlayerOverrides = Partial<Pick<PlayerDeps, "fetch" | "createAudio" | "createUrl" | "revokeUrl">>;

// Plays only the bundled pre-rendered 112 audio on an explicit press; never calls /api/speak.
export function createUrgentPlayer(onState: (s: PlayerState) => void, deps: UrgentPlayerOverrides = {}): SpeechPlayer {
  const load = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  return new SpeechPlayer({
    fetch: (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url.startsWith(PRERENDERED_PREFIX)) return load(input, init);
      return Promise.resolve(
        new Response(JSON.stringify({ error: { code: "UNAVAILABLE", message: "prerendered only" } }), {
          status: 503,
          headers: { "content-type": "application/json" },
        }),
      );
    },
    createAudio: deps.createAudio ?? (() => new Audio()),
    createUrl: deps.createUrl ?? ((b) => URL.createObjectURL(b)),
    revokeUrl: deps.revokeUrl ?? ((u) => URL.revokeObjectURL(u)),
    lookup: prerenderedFor,
    onState,
  });
}

export function UrgentAudio() {
  const { t, locale } = useI18n();
  const session = useSession();
  const [state, setState] = useState<PlayerState>("idle");
  const [player] = useState(() => createUrgentPlayer(setState));

  // Profile switch, language change or leaving the urgent panel silences playback.
  useEffect(() => () => player.stop(), [player, session.id, locale]);

  const text = phraseText("urgent_112", locale);
  const busy = state === "loading" || state === "playing";
  const action = () => {
    if (busy) {
      player.stop();
    } else if (state === "blocked") {
      void player.resume();
    } else {
      void player.speak(text, locale, session.signal);
    }
  };

  return (
    <>
      <p>
        <button type="button" className="button" onClick={action}>
          {busy ? (
            <>
              <Square size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("sos.stop")}
            </>
          ) : (
            <>
              <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("sos.urgentAudio.play")}
            </>
          )}
        </button>
      </p>
      <p className="ayu-caption" lang={locale}>
        {text}
      </p>
      <p className="hint">{VOICE_ATTRIBUTION}</p>
      {state === "error" && (
        <p className="hint" role="status" aria-live="polite">
          {t("sos.urgentAudio.failed")}
        </p>
      )}
    </>
  );
}
