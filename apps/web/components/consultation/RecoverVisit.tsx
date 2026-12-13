"use client";

import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { findUnfinished, markInterrupted, recordedMs, timeline } from "@/lib/consultation/visitRecovery";
import type { VisitAudioRepository, VisitRecording } from "@/lib/db/visitAudio";
import { useLocale, useT } from "@/lib/i18n/context";
import type { Session, SessionManager } from "@/lib/session/session";
import { formatTime } from "./labels";
import { GAP_KEYS, RecordVisit } from "./RecordVisit";
import { clock, notifyVisitsChanged, useVisitRepo } from "./VisitRecordings";

type Props = {
  profileId: string;
  profileName: string;
  session: Session;
  liveVisitId: string | null;
  onLiveChange: (id: string | null) => void;
  disabled: boolean;
};

export async function recoverRows(repo: VisitAudioRepository, manager: SessionManager, session: Session, live: ReadonlySet<string>) {
  if (!session.profileId || !manager.isCurrent(session)) return [];
  const rows = await findUnfinished(repo, session.profileId, live);
  const result: VisitRecording[] = [];
  for (const row of rows) {
    if (!manager.isCurrent(session)) return [];
    if (live.has(row.id)) continue;
    const updated = row.state === "capturing"
      ? await manager.commit(session, pid => markInterrupted(repo, pid, row.id))
      : row;
    if (updated.state !== "stopped") result.push(updated);
  }
  return result;
}

export async function resolveVisit(repo: VisitAudioRepository, manager: SessionManager, session: Session, id: string, action: "finish" | "delete") {
  await manager.commit(session, async pid => {
    if (action === "delete") await repo.remove(pid, id);
    else await repo.setState(pid, id, "stopped");
  });
  notifyVisitsChanged();
}

type CardProps = {
  row: VisitRecording;
  disabled: boolean;
  confirming: boolean;
  onAction: (action: "continue" | "finish" | "confirm" | "delete" | "cancel") => void;
};

export function RecoveryCard({ row, disabled, confirming, onAction }: CardProps) {
  const t = useT();
  const time = formatTime(row.startedAt, useLocale());
  const items = timeline(row);
  return (
    <section className="card glass-strong">
      <h2>{t("consultation.visit.recover.title", { time })}</h2>
      <p>{t("consultation.visit.recover.length", { length: clock(recordedMs(row)) })} · {t("consultation.visit.gaps", { count: row.gaps.length })}</p>
      {row.audioDeleted ? <p>{t("consultation.visit.audioDeleted")}</p> : (
        <div aria-hidden="true" style={{ display: "flex", gap: 1, overflow: "hidden" }}>
          {items.map((item, i) => (
            <span key={i} style={{
              flexGrow: Math.max(1, (item.endMs ?? item.startMs) - item.startMs),
              minWidth: 3, height: 8, borderRadius: 2, background: "currentColor",
              opacity: item.kind === "gap" ? 0.25 : 1,
            }} />
          ))}
        </div>
      )}
      {items.map((item, i) => item.kind === "gap" && (
        <p key={i} className="row-meta">{clock(item.startMs)} · {t(GAP_KEYS[item.reason])}</p>
      ))}
      {confirming ? (
        <>
          <p role="alert">{t("consultation.visit.confirmRecording", { time })}</p>
          <div className="actions">
            <button type="button" disabled={disabled} className="button button-glass" onClick={() => onAction("cancel")}>{t("consultation.record.cancel")}</button>
            <button type="button" disabled={disabled} className="button button-ghost" onClick={() => onAction("delete")}>{t("consultation.visit.deleteRecording")}</button>
          </div>
        </>
      ) : (
        <div className="actions">
          {!row.audioDeleted && <button type="button" disabled={disabled} className="button button-primary" aria-haspopup="dialog" onClick={() => onAction("continue")}>{t("consultation.visit.recover.continue")}</button>}
          <button type="button" disabled={disabled} className="button button-glass" onClick={() => onAction("finish")}>{t("consultation.visit.recover.finish")}</button>
          <button type="button" disabled={disabled} className="button button-ghost" onClick={() => onAction("confirm")}>{t("consultation.visit.deleteRecording")}</button>
        </div>
      )}
    </section>
  );
}

export function RecoverVisit({ profileId, profileName, session, liveVisitId, onLiveChange, disabled }: Props) {
  const t = useT();
  const repo = useVisitRepo();
  const { session: manager } = useProfiles();
  const [rows, setRows] = useState<VisitRecording[]>([]);
  const [continuing, setContinuing] = useState<VisitRecording | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!repo || continuing || session.profileId !== profileId) return;
    let mounted = true;
    const ids = new Set(liveVisitId ? [liveVisitId] : []);
    recoverRows(repo, manager, session, ids).then(
      result => {
        if (!mounted || !manager.isCurrent(session)) return;
        setRows(result);
        setFailed(false);
      },
      () => { if (mounted && manager.isCurrent(session)) setFailed(true); },
    );
    return () => { mounted = false; };
  }, [repo, manager, session, profileId, liveVisitId, continuing, version]);

  if (!repo || !manager.isCurrent(session)) return null;
  const act = (row: VisitRecording, action: Parameters<CardProps["onAction"]>[0]) => {
    if (busy || disabled || liveVisitId || !manager.isCurrent(session)) return;
    setConfirming(null);
    if (action === "cancel") return;
    if (action === "confirm") return setConfirming(row.id);
    if (action === "continue") return setContinuing(row);
    if (action === "delete" && confirming !== row.id) return;
    setBusy(true);
    void resolveVisit(repo, manager, session, row.id, action).then(
      () => {
        if (!manager.isCurrent(session)) return;
        setRows(previous => previous.filter(r => r.id !== row.id));
        setFailed(false);
      },
      () => { if (manager.isCurrent(session)) setFailed(true); },
    ).finally(() => { if (manager.isCurrent(session)) setBusy(false); });
  };

  return (
    <>
      {failed && <div className="notice" role="alert">{t("consultation.visit.recover.error")}
        <button type="button" className="button button-glass" onClick={() => setVersion(v => v + 1)}>{t("consultation.record.tryAgain")}</button>
      </div>}
      {rows.map(row => row.id !== liveVisitId && (
        <RecoveryCard key={row.id} row={row} disabled={disabled || busy || !!liveVisitId || !!continuing}
          confirming={confirming === row.id} onAction={action => act(row, action)} />
      ))}
      {continuing && (
        <RecordVisit profileId={profileId} profileName={profileName} locale={continuing.locale}
          session={session} isCurrent={s => manager.isCurrent(s)} continueId={continuing.id}
          onLiveChange={onLiveChange} onClosed={() => setContinuing(null)} />
      )}
    </>
  );
}
