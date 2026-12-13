"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { ErrorState } from "@/components/ui/StateView";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { openDb } from "@/lib/db/idb";
import { VisitAudioRepository, type VisitRecording } from "@/lib/db/visitAudio";
import { useLocale, useT } from "@/lib/i18n/context";
import type { Session } from "@/lib/session/session";
import { formatTime } from "./labels";
import { ServerVisitTranscript } from "./ServerVisitTranscript";
import type { PreparedQuestion } from "@/lib/consultation/questions";

type Props = { profileId: string; session: Session; isCurrent: (s: Session) => boolean };

// The recorder and this list are siblings in the workspace, so changes are announced here.
const listeners = new Set<() => void>();
export function notifyVisitsChanged(): void {
  for (const fn of listeners) fn();
}

// The profile context does not expose its database, so the visit screens share one connection.
let shared: Promise<VisitAudioRepository> | null = null;
export function useVisitRepo(): VisitAudioRepository | null {
  const [repo, setRepo] = useState<VisitAudioRepository | null>(null);
  useEffect(() => {
    let live = true;
    shared ??= openDb().then((db) => new VisitAudioRepository(db));
    shared.then(
      (r) => live && setRepo(r),
      () => {
        shared = null;
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return repo;
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export const visitLength = (r: VisitRecording) => {
  const last = r.parts.at(-1);
  return last ? last.offsetMs + last.durationMs : 0;
};

type UrlApi = Pick<typeof URL, "createObjectURL" | "revokeObjectURL">;

// One URL per part, since each part is its own decodable file. Returns null if the profile
// changed while the audio loaded, so nothing is created for a stale view.
export async function loadParts(
  repo: VisitAudioRepository,
  profileId: string,
  recording: VisitRecording,
  live: () => boolean,
  api: UrlApi = URL,
): Promise<{ urls: string[]; revoke: () => void } | null> {
  const blobs = await Promise.all(recording.parts.filter((p) => p.bytes > 0).map((p) => repo.partBlob(profileId, recording.id, p.part)));
  if (!live()) return null;
  const urls = blobs.map((b) => api.createObjectURL(b));
  return { urls, revoke: () => urls.forEach((u) => api.revokeObjectURL(u)) };
}

function Player({ repo, recording, profileId, session, isCurrent, onClose }: Props & { repo: VisitAudioRepository; recording: VisitRecording; onClose: () => void }) {
  const t = useT();
  const [urls, setUrls] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useReturnFocus(true);
  useEffect(() => closeRef.current?.focus(), []);
  useEffect(() => {
    let open = true;
    let revoke: (() => void) | null = null;
    loadParts(repo, profileId, recording, () => open && isCurrent(session)).then(
      (got) => {
        if (!got) return;
        revoke = got.revoke;
        setUrls(got.urls);
      },
      () => open && setFailed(true),
    );
    return () => {
      open = false;
      revoke?.();
    };
  }, [repo, profileId, recording, session, isCurrent]);
  return (
    <div className="row-extra">
      {failed && <p className="notice" role="alert">{t("consultation.visit.playError")}</p>}
      {urls?.map((url, i) => {
        const label = t("consultation.visit.part", { n: i + 1, total: urls.length });
        return (
          <figure key={url} style={{ margin: "8px 0" }}>
            <figcaption className="row-meta ayu-caption">{label}</figcaption>
            <audio controls src={url} aria-label={label} style={{ width: "100%" }} />
          </figure>
        );
      })}
      <button ref={closeRef} type="button" className="button button-ghost" onClick={onClose}>{t("consultation.visit.close")}</button>
    </div>
  );
}

function Confirm({ question, yes, onYes, onNo }: { question: string; yes: string; onYes: () => void; onNo: () => void }) {
  const t = useT();
  const noRef = useRef<HTMLButtonElement>(null);
  useReturnFocus(true);
  useEffect(() => noRef.current?.focus(), []);
  return (
    <div className="row-extra">
      <p className="notice" role="alert">{question}</p>
      <div className="actions">
        <button type="button" className="button button-danger" onClick={onYes}>{yes}</button>
        <button ref={noRef} type="button" className="button button-glass" onClick={onNo}>{t("consultation.record.cancel")}</button>
      </div>
    </div>
  );
}

export type RowAction = "play" | "audio" | "recording";

export function VisitRow({ recording, onAction, children, transcriptAction }: {
  recording: VisitRecording;
  onAction: (a: RowAction) => void;
  children?: React.ReactNode;
  transcriptAction?: React.ReactNode;
}) {
  const t = useT();
  const uiLocale = useLocale();
  const time = formatTime(recording.startedAt, uiLocale);
  return (
    <li>
      <div className="row">
        <span className="row-title">{time}</span>
        {recording.audioDeleted && <span className="state">{t("consultation.visit.audioDeleted")}</span>}
        <span className="row-meta">
          {clock(visitLength(recording))} · {t("consultation.visit.gaps", { count: recording.gaps.length })}
        </span>
      </div>
      <div className="actions row-extra">
        {transcriptAction}
        {!recording.audioDeleted && (
          <>
            <button type="button" className="button button-glass" onClick={() => onAction("play")}>{t("consultation.visit.play")}</button>
            <button type="button" className="button button-ghost" onClick={() => onAction("audio")}>{t("consultation.visit.deleteAudio")}</button>
          </>
        )}
        <button type="button" className="button button-ghost" onClick={() => onAction("recording")}>{t("consultation.visit.deleteRecording")}</button>
      </div>
      {children}
    </li>
  );
}

export function VisitRecordings({ profileId, session, isCurrent, questions = [], savedDraftIds = [],
  transcribeVisitId, onClearTranscribe, onOpenTranscript }: Props & {
  questions?: PreparedQuestion[];
  savedDraftIds?: string[];
  transcribeVisitId?: string | null;
  onClearTranscribe?: () => void;
  onOpenTranscript?: (id: string) => void;
}) {
  const { session: manager } = useProfiles();
  const t = useT();
  const uiLocale = useLocale();
  const repo = useVisitRepo();
  const [rows, setRows] = useState<VisitRecording[]>([]);
  const [error, setError] = useState<"load" | "action" | null>(null);
  const [open, setOpen] = useState<{ id: string; action: RowAction | "transcribe" } | null>(null);
  const [version, setVersion] = useState(0);
  const opened = transcribeVisitId ? { id: transcribeVisitId, action: "transcribe" } as const : open;
  const close = () => {
    setOpen(null);
    onClearTranscribe?.();
  };
  const show = (id: string, action: RowAction | "transcribe") => {
    onClearTranscribe?.();
    setOpen({ id, action });
  };

  useEffect(() => {
    const changed = () => setVersion((v) => v + 1);
    listeners.add(changed);
    return () => {
      listeners.delete(changed);
    };
  }, []);

  useEffect(() => {
    if (!repo) return;
    let live = true;
    repo.list(profileId).then(
      (got) => {
        if (!live || !isCurrent(session)) return;
        setRows(got);
        setError((e) => (e === "load" ? null : e));
      },
      () => live && setError("load"),
    );
    return () => {
      live = false;
    };
  }, [repo, profileId, session, isCurrent, version]);

  if (!repo || (rows.length === 0 && !error)) return null;

  const run = (write: (pid: string) => Promise<unknown>) => {
    close();
    setError(null);
    manager.commit(session, write).then(
      () => setVersion((v) => v + 1),
      () => {
        if (isCurrent(session)) setError("action");
      },
    );
  };

  return (
    <section className="card glass consultation-saved" aria-labelledby="visits-heading">
      <h2 id="visits-heading" className="section-heading">{t("consultation.visit.listTitle")}</h2>
      {error === "load" && <ErrorState onRetry={() => setVersion((v) => v + 1)} />}
      {error === "action" && <p className="notice" role="alert">{t("consultation.visit.actionError")}</p>}
      <ul className="rows">
        {rows.map((r) => {
          const time = formatTime(r.startedAt, uiLocale);
          const linkedId = r.transcript?.consultationId;
          let transcriptAction;
          if (onOpenTranscript && linkedId && savedDraftIds.includes(linkedId)) {
            transcriptAction = <button type="button" className="button button-glass" onClick={() => onOpenTranscript(linkedId)}>
              {t("consultationFlow.serverVisit.open")}
            </button>;
          } else if (onOpenTranscript && r.state === "stopped" && !r.audioDeleted && r.parts.some((part) => part.bytes > 0)) {
            transcriptAction = <button type="button" className="button button-primary" onClick={() => show(r.id, "transcribe")}>
              {t("consultationFlow.serverVisit.title")}
            </button>;
          }
          return (
            <VisitRow key={r.id} recording={r} transcriptAction={transcriptAction} onAction={(action) => show(r.id, action)}>
              {opened?.id !== r.id ? null : opened.action === "transcribe" && onOpenTranscript ? (
                <ServerVisitTranscript repo={repo} recording={r} session={session} questions={questions}
                  onReady={(id) => { close(); onOpenTranscript(id); }} onClose={close} />
              ) : opened.action === "play" ? (
                <Player repo={repo} recording={r} profileId={profileId} session={session} isCurrent={isCurrent} onClose={close} />
              ) : opened.action === "audio" ? (
                <Confirm
                  question={t("consultation.visit.confirmAudio", { time })}
                  yes={t("consultation.visit.deleteAudio")}
                  onYes={() => run((pid) => repo.removeAudio(pid, r.id))}
                  onNo={close}
                />
              ) : (
                <Confirm
                  question={t("consultation.visit.confirmRecording", { time })}
                  yes={t("consultation.visit.deleteRecording")}
                  onYes={() => run((pid) => repo.remove(pid, r.id))}
                  onNo={close}
                />
              )}
            </VisitRow>
          );
        })}
      </ul>
    </section>
  );
}
