"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import type { LocaleCode } from "@/lib/i18n/types";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";

export type ReadAloudController = {
  state: PlayerState;
  deviceSpeech: boolean;
  speakingText: string | null;
  busy: boolean;
  play: (text: string, locale: LocaleCode) => void;
  stop: () => void;
  resume: () => void;
};

export function useReadAloud(): ReadAloudController {
  const session = useSession();
  const [state, setState] = useState<PlayerState>("idle");
  const [deviceSpeech, setDeviceSpeech] = useState(false);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...args) => fetch(...args),
        createAudio: () => new Audio(),
        createUrl: (blob) => URL.createObjectURL(blob),
        revokeUrl: (url) => URL.revokeObjectURL(url),
        onState: setState,
      }),
  );

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setDeviceSpeech(false);
    player.stop();
  }, [player]);

  useEffect(() => {
    const cancelAll = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      player.stop();
    };
    session.signal.addEventListener("abort", cancelAll);
    return () => {
      session.signal.removeEventListener("abort", cancelAll);
      cancelAll();
    };
  }, [player, session]);

  const play = useCallback(
    (text: string, locale: LocaleCode) => {
      if (session.signal.aborted || !text.trim()) return;
      setSpeakingText(text);
      const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
      const voice = synth?.getVoices().find((item) => item.localService && item.lang.split("-")[0] === locale.split("-")[0]);
      if (synth && voice && typeof SpeechSynthesisUtterance !== "undefined") {
        player.stop();
        synth.cancel();
        const speech = new SpeechSynthesisUtterance(text);
        speech.voice = voice;
        speech.lang = locale;
        speech.onend = () => setDeviceSpeech(false);
        speech.onerror = () => {
          setDeviceSpeech(false);
          if (!session.signal.aborted) {
            void player.speak(text, locale, session.signal);
          }
        };
        setState("idle");
        setDeviceSpeech(true);
        synth.speak(speech);
      } else {
        setDeviceSpeech(false);
        void player.speak(text, locale, session.signal);
      }
    },
    [player, session],
  );

  const resume = useCallback(() => {
    void player.resume();
  }, [player]);

  const busy = deviceSpeech || state === "playing" || state === "loading" || state === "blocked";

  return { state, deviceSpeech, speakingText, busy, play, stop, resume };
}
