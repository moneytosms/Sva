"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { commandText } from "@/lib/ayu/ask";
import type { LocaleCode } from "@/lib/i18n/types";
import type { Session, SessionManager } from "@/lib/session/session";
import { useCapability } from "@/lib/status/useCapability";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";
import { attachLifecycle, browserDeps, COMMAND, ConsultationRecorder } from "@/lib/voice/recorder";

const noSubscription = () => () => undefined;

export function useWalkthroughVoice(
  session: Session,
  manager: SessionManager,
  voiceLocale: LocaleCode,
  onCommand: (text: string) => void,
) {
  const { stt } = useCapability();
  const [playback, setPlayback] = useState<PlayerState>("idle");
  const [caption, setCaption] = useState<{ text: string; locale: LocaleCode } | null>(null);
  const [lastCommand, setLastCommand] = useState("");
  const [player] = useState(() => new SpeechPlayer({
    fetch: (...args) => fetch(...args),
    createAudio: () => new Audio(),
    createUrl: (blob) => URL.createObjectURL(blob),
    revokeUrl: (url) => URL.revokeObjectURL(url),
    preferDeviceVoice: true,
    onState: setPlayback,
  }));
  // Keep this flow opt-in and use only the local Sva speech provider. The existing
  // command recorder owns microphone tracks, silence detection and request limits.
  const [recorder] = useState(() => {
    const deps = browserDeps();
    return deps ? new ConsultationRecorder(session, (value) => manager.isCurrent(value), voiceLocale, deps, COMMAND) : null;
  });
  const snapshot = useSyncExternalStore(recorder?.subscribe ?? noSubscription, () => recorder?.snapshot() ?? null, () => null);
  const handle = useEffectEvent((text: string) => {
    if (!manager.isCurrent(session)) return;
    setLastCommand(text);
    onCommand(text);
  });
  useEffect(() => {
    if (!recorder) return;
    const unsubscribe = recorder.subscribe((next) => {
      if (next.phase !== "done" || !next.result) return;
      const text = commandText(next.result).trim();
      recorder.reset();
      handle(text);
    });
    const detach = attachLifecycle(recorder, window, document);
    return () => {
      unsubscribe();
      detach();
    };
  }, [recorder]);
  useEffect(() => () => player.stop(), [player]);

  const speak = (text: string, locale: LocaleCode) => {
    if (!manager.isCurrent(session)) return;
    recorder?.cancel();
    setCaption({ text, locale });
    void player.speak(text, locale, session.signal);
  };
  const start = () => {
    if (!recorder || !stt || !manager.isCurrent(session)) return;
    player.stop();
    setCaption(null);
    setLastCommand("");
    recorder.reset();
    recorder.begin();
    void recorder.start(voiceLocale);
  };
  const stopSpeaking = () => {
    player.stop();
    setCaption(null);
  };
  return {
    caption, playback, lastCommand, speak, stopSpeaking, start,
    ready: !!recorder && stt,
    phase: snapshot?.phase ?? "idle",
    stopRecording: () => recorder?.stop(),
    cancelRecording: () => recorder?.cancel(),
    resume: () => void player.resume(),
  };
}
