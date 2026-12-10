"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { commandText } from "@/lib/ayu/ask";
import type { LocaleCode } from "@/lib/db/profiles";
import { useT } from "@/lib/i18n/context";
import { useCapability } from "@/lib/status/useCapability";
import { attachLifecycle, browserDeps, COMMAND, ConsultationRecorder } from "@/lib/voice/recorder";

const noopSubscribe = () => () => {};

export function EmergencyDictation({
  locale,
  disabled,
  onActive,
  onText,
}: {
  locale: LocaleCode;
  disabled: boolean;
  onActive: (active: boolean) => void;
  onText: (text: string) => void;
}) {
  const t = useT();
  const { session: manager } = useProfiles();
  const session = useSession();
  const capability = useCapability();
  const [recorder] = useState(() => {
    const deps = browserDeps();
    return deps && new ConsultationRecorder(session, (s) => manager.isCurrent(s), locale, deps, COMMAND);
  });
  const snap = useSyncExternalStore(
    recorder?.subscribe ?? noopSubscribe,
    () => recorder?.snapshot() ?? null,
    () => null,
  );
  useEffect(() => (recorder ? attachLifecycle(recorder, window, document) : undefined), [recorder]);
  useEffect(
    () =>
      recorder?.subscribe((state) => {
        if (session.signal.aborted) return;
        if (state.phase === "done" && state.result) {
          onText(commandText(state.result).trim());
          recorder.reset();
        }
        if (["done", "cancelled", "error", "idle"].includes(state.phase)) onActive(false);
      }),
    [onActive, onText, recorder, session],
  );
  const phase = snap?.phase;
  const active = phase === "requesting" || phase === "listening" || phase === "paused" || phase === "stopping" || phase === "transcribing";

  return (
    <div className="actions">
      {!active && (
        <button
          type="button"
          className="button"
          disabled={!recorder || !capability.stt || disabled}
          onClick={() => {
            onActive(true);
            recorder?.begin();
            void recorder?.start();
          }}
        >
          {t("visit.emergency.dictate")}
        </button>
      )}
      {(phase === "listening" || phase === "paused") && (
        <button type="button" className="button button-primary" onClick={() => recorder?.stop()}>
          {t("visit.emergency.stopTranscribe")}
        </button>
      )}
      {active && (
        <button type="button" className="button" onClick={() => recorder?.cancel()}>
          {t("visit.emergency.discard")}
        </button>
      )}
      <p role="status" className="hint">
        {phase === "listening"
          ? t("visit.emergency.recording")
          : phase === "error"
            ? t("visit.emergency.transcribeError")
            : active
              ? t("visit.emergency.preparing")
              : !capability.stt
                ? t("visit.emergency.needSpeech")
                : ""}
      </p>
    </div>
  );
}
