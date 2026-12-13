"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { ServerVisitError, transcribeVisitOnServer } from "@/lib/consultation/serverVisit";
import type { PreparedQuestion } from "@/lib/consultation/questions";
import type { VisitAudioRepository, VisitRecording } from "@/lib/db/visitAudio";
import { useT } from "@/lib/i18n/context";
import { currentMode } from "@/lib/processing/mode";
import type { Session } from "@/lib/session/session";

type Props = {
  repo: VisitAudioRepository;
  recording: VisitRecording;
  session: Session;
  questions: PreparedQuestion[];
  onReady: (id: string) => void;
  onClose: () => void;
};

export function ServerVisitTranscript({ repo, recording, session, questions, onReady, onClose }: Props) {
  const t = useT();
  const { session: manager } = useProfiles();
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<ServerVisitError["code"] | null>(null);
  useReturnFocus(true);
  useEffect(() => {
    heading.current?.focus();
    return () => pending.current?.abort();
  }, []);

  const begin = async () => {
    if (pending.current || !manager.isCurrent(session) || session.profileId !== recording.profileId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    pending.current = controller;
    setError(null);
    setProgress({ done: 0, total: recording.parts.filter((part) => part.bytes > 0).length });
    try {
      const latest = await repo.get(recording.profileId, recording.id);
      if (!latest || latest.state !== "stopped" || latest.audioDeleted) throw new ServerVisitError("failed");
      const segments = await transcribeVisitOnServer({
        recording: latest, signal,
        readPart: (part) => repo.partBlob(latest.profileId, latest.id, part),
        onProgress: (done, total) => setProgress({ done, total }),
      });
      signal.throwIfAborted();
      if (currentMode() !== "connected") throw new ServerVisitError("deviceOnly");
      const draft = await manager.commit(session, (profileId) =>
        repo.retainServerTranscript(profileId, latest.id, segments, questions, signal));
      if (!signal.aborted && manager.isCurrent(session)) onReady(draft.id);
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof ServerVisitError ? cause.code : "failed");
    } finally {
      pending.current = null;
      if (!signal.aborted) setProgress(null);
    }
  };

  const deviceOnly = currentMode() !== "connected" || error === "deviceOnly";
  const errorKey = error === "empty" ? "consultationFlow.serverVisit.empty"
    : error === "tooLong" ? "consultationFlow.serverVisit.tooLong"
    : "consultationFlow.serverVisit.failed";
  return (
    <section className="row-extra form">
      <h3 ref={heading} tabIndex={-1}>{t("consultationFlow.serverVisit.title")}</h3>
      <p className="hint">{t(deviceOnly ? "consultationFlow.serverVisit.deviceOnly" : "consultationFlow.serverVisit.preview")}</p>
      {recording.gaps.length > 0 && <p className="notice">{t("consultationFlow.serverVisit.gaps")}</p>}
      {progress && <p role="status">{t("consultationFlow.serverVisit.progress", progress)}</p>}
      {error && !deviceOnly && <p role="alert">{t(errorKey)}</p>}
      <div className="actions">
        {deviceOnly ? (
          <Link href="/settings/processing/" className="button">{t("processing.heading")}</Link>
        ) : !progress && (
          <button type="button" className="button button-primary" onClick={() => void begin()}>
            {t("consultationFlow.serverVisit.send")}
          </button>
        )}
        <button type="button" className="button button-ghost" onClick={() => { pending.current?.abort(); onClose(); }}>
          {t("consultation.record.cancel")}
        </button>
      </div>
    </section>
  );
}
