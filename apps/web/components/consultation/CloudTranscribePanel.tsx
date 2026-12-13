"use client";

import { CloudUpload } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CatalogueRoute } from "@sva/contracts";
import type { z } from "zod";
import { Sheet } from "@/components/ui/Sheet";
import { fetchCatalogue } from "@/lib/ayu/routedIntent";
import { activeGrant, type Grant, subscribe } from "@/lib/consent/grants";
import {
  batchRouteKey, type BatchProgress, type Deletion, type FailReason, type ImportedTurns, importAsRevision,
  transcribeRecording, VOICES_PER_PART,
} from "@/lib/consultation/batchTranscribe";
import type { ConsultationDraft, DraftStore } from "@/lib/consultation/model";
import type { VisitRecording } from "@/lib/db/visitAudio";
import { useT } from "@/lib/i18n/context";
import type { Session } from "@/lib/session/session";
import { useProfiles } from "../ProfileProvider";
// Same fact list and button row as the Settings preview, so both consent sheets read alike.
import styles from "../settings/ProcessingConsentSection.module.css";
import { clock, useVisitRepo, visitLength } from "./VisitRecordings";

type Route = z.infer<typeof CatalogueRoute>;

export type CloudState =
  | { kind: "idle" }
  | { kind: "preview"; route: Route }
  | { kind: "running"; grantId: string; progress: BatchProgress }
  | { kind: "result"; grantId: string; expected: number; imported: ImportedTurns; processors: string[]; deletion: Deletion }
  | { kind: "importing"; grantId: string }
  | { kind: "imported"; deletion: Deletion }
  | { kind: "stopped"; deletion: Deletion | null }
  | { kind: "cancelled"; deletion: Deletion | null }
  | { kind: "changed" }
  | { kind: "failed"; reason: FailReason; deletion: Deletion | null }
  | { kind: "unavailable" };

// A result belongs to one grant and one revision: turning visit recordings off, choosing
// another route or editing the transcript drops it, so a stale import is never offered.
export function visibleCloudResult(state: CloudState, g: Grant | null, latestRevision: number) {
  return state.kind === "result" && g !== null && g.id === state.grantId && state.expected === latestRevision ? state : null;
}

// The recording this transcript was made from, while its audio is still on the device.
export const sourceRecording = (rows: VisitRecording[], draftId: string) =>
  rows.find((r) => r.transcript?.consultationId === draftId && !r.audioDeleted && r.parts.some((p) => p.bytes > 0)) ?? null;

type Props = {
  store: DraftStore; draft: ConsultationDraft; profileId: string; session: Session;
  isCurrent: (s: Session) => boolean; onImported: (imported: ImportedTurns) => void;
};

// Optional cloud transcript of a recorded visit (#380). Shown only when visit recordings
// are turned on for an approved route in Settings and the recording's audio is still here.
// Nothing leaves the device before the preview's Send. The result is added only on the
// person's choice, as a new version; the earlier version and the recording stay.
export function CloudTranscribePanel({ store, draft, profileId, session, isCurrent, onImported }: Props) {
  const t = useT();
  const { session: manager } = useProfiles();
  const repo = useVisitRepo();
  const g = useSyncExternalStore(subscribe, () => activeGrant(profileId, "consultation_stt"), () => null);
  const [recording, setRecording] = useState<VisitRecording | null>(null);
  const [state, setState] = useState<CloudState>({ kind: "idle" });
  const cancelRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!repo) return;
    let live = true;
    repo.list(profileId).then(
      (rows) => { if (live && isCurrent(session)) setRecording(sourceRecording(rows, draft.id)); },
      () => { if (live) setRecording(null); },
    );
    return () => { live = false; };
  }, [repo, profileId, draft.id, session, isCurrent]);

  // A grant for live recording names a provider, not a catalogue route, so it never sends here.
  const routed = g !== null && g.route.includes("@") ? g : null;
  if (!routed || !recording || !repo) return null;
  const shown = visibleCloudResult(state, routed, draft.latestRevision);
  const lang = draft.locale;

  const open = async () => {
    const catalogue = await fetchCatalogue(session.signal);
    if (!isCurrent(session)) return;
    const route = catalogue?.routes.find((r) => r.capability === "stt_long" && r.availability === "available" && batchRouteKey(r) === routed.route);
    setState(route ? { kind: "preview", route } : { kind: "unavailable" });
  };

  const send = async (route: Route) => {
    const cancel = new AbortController();
    cancelRef.current = cancel;
    const expected = draft.latestRevision;
    const parts = recording.parts.filter((p) => p.bytes > 0).map((p) => ({
      blob: () => repo.partBlob(profileId, recording.id, p.part), offsetMs: p.offsetMs,
    }));
    setState({ kind: "running", grantId: routed.id, progress: { part: 1, total: parts.length, state: "uploading" } });
    const out = await transcribeRecording({
      parts, grant: routed, route: { routeId: route.routeId, version: route.version }, locale: recording.locale,
      sessionId: session.id, signal: session.signal, cancel: cancel.signal,
      onProgress: (progress) => { if (isCurrent(session) && !cancel.signal.aborted) setState({ kind: "running", grantId: routed.id, progress }); },
    });
    cancelRef.current = null;
    if (!isCurrent(session)) return;
    switch (out.kind) {
      case "done": return setState({ kind: "result", grantId: routed.id, expected, imported: out.imported, processors: out.processors, deletion: out.deletion });
      case "no_grant": return setState({ kind: "idle" });
      case "revoked": return setState({ kind: "stopped", deletion: out.deletion });
      case "cancelled": return setState({ kind: "cancelled", deletion: out.deletion });
      case "failed": return setState({ kind: "failed", reason: out.reason, deletion: out.deletion });
    }
  };

  const add = async (result: Extract<CloudState, { kind: "result" }>) => {
    setState({ kind: "importing", grantId: result.grantId });
    const outcome = await importAsRevision({
      grant: routed, store, draftId: draft.id, expected: result.expected, segments: result.imported.segments,
      commit: (write) => manager.commit(session, write),
    });
    if (!isCurrent(session)) return;
    if (outcome === "imported") {
      setState({ kind: "imported", deletion: result.deletion });
      onImported(result.imported);
    } else {
      setState(outcome === "changed" ? { kind: "changed" } : outcome === "revoked" ? { kind: "stopped", deletion: null } : { kind: "failed", reason: "failed", deletion: null });
    }
  };

  const close = () => setState({ kind: "idle" });
  const deletionNote = (d: Deletion | null) => d && <p className="hint">{t(`consultation.cloud.deletion.${d}`)}</p>;
  const busy = state.kind === "running" || state.kind === "importing";

  return (
    <section className="card glass stack" aria-labelledby="cloud-transcript-heading">
      <h3 id="cloud-transcript-heading" className="section-heading">{t("consultation.cloud.title")}</h3>
      <p className="hint">{t("consultation.cloud.body")}</p>
      {!busy && !shown && (
        <button type="button" className="button button-glass" aria-haspopup="dialog" onClick={() => void open()}>
          <CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" /> {t("consultation.cloud.open")}
        </button>
      )}
      {state.kind === "running" && (
        <div className="stack" role="status" aria-live="polite">
          <p className="hint">
            {t("consultation.cloud.progress", { part: state.progress.part, total: state.progress.total })}{" "}
            {t(`consultation.cloud.state.${state.progress.state}`)}
          </p>
          <button type="button" className="button button-ghost" onClick={() => cancelRef.current?.abort()}>{t("consultation.cloud.cancel")}</button>
        </div>
      )}
      {state.kind === "importing" && <p className="hint" role="status">{t("consultation.cloud.importing")}</p>}
      {state.kind === "imported" && <div role="status"><p className="notice">{t("consultation.cloud.imported")}</p>{deletionNote(state.deletion)}</div>}
      {state.kind === "stopped" && <div role="status"><p className="notice">{t("consultation.cloud.stopped")}</p>{deletionNote(state.deletion)}</div>}
      {state.kind === "cancelled" && <div role="status"><p className="notice">{t("consultation.cloud.cancelled")}</p>{deletionNote(state.deletion)}</div>}
      {state.kind === "changed" && <p className="notice" role="status">{t("consultation.cloud.changed")}</p>}
      {state.kind === "failed" && <div role="status"><p className="notice">{t(`consultation.cloud.fail.${state.reason}`)}</p>{deletionNote(state.deletion)}</div>}
      {state.kind === "unavailable" && <p className="notice" role="status">{t("consultation.cloud.unavailable")}</p>}
      {shown && (
        <div className="stack" aria-live="polite">
          <h4 className="field-label">{t("consultation.cloud.resultTitle", { provider: shown.processors.join(", ") })}</h4>
          <p className="hint">{t("consultation.cloud.resultNote")}</p>
          <ol className="rows">
            {shown.imported.segments.map((s, i) => (
              <li key={s.id} className="row">
                {shown.imported.turns[i] !== null && (
                  <span className="row-meta">{t("consultation.cloud.turn", { n: ((shown.imported.turns[i] ?? 0) % VOICES_PER_PART) + 1 })}</span>
                )}
                <p className="segment-text" lang={lang}>{s.text}</p>
              </li>
            ))}
          </ol>
          {deletionNote(shown.deletion)}
          <p className="hint">{t("consultation.cloud.importNote")}</p>
          <div className="actions">
            <button type="button" className="button button-ghost" onClick={close}>{t("consultation.cloud.discard")}</button>
            <button type="button" className="button button-primary" onClick={() => void add(shown)}>{t("consultation.cloud.import")}</button>
          </div>
        </div>
      )}
      {state.kind === "preview" && (
        <Sheet title={t("consultation.cloud.previewTitle")} onClose={close}>
          <dl className={styles.facts}>
            <dt>{t("consultation.remote.where")}</dt><dd>{t("consultation.remote.outside")}</dd>
            <dt>{t("consultation.remote.recipient")}</dt>
            <dd>{state.route.processors.map((p) => p.region ? `${p.name} (${p.region})` : p.name).join(", ")}</dd>
            <dt>{t("consultation.remote.sent")}</dt><dd>{t("consultation.cloud.sentAudio", { length: clock(visitLength(recording)) })}</dd>
            <dt>{t("cloudSpeech.retention")}</dt><dd>{t(`cloudSpeech.retain.${state.route.retention}`)}</dd>
            <dt>{t("consultation.cloud.deleting")}</dt><dd>{t("consultation.cloud.deletingValue")}</dd>
            <dt>{t("cloudSpeech.training")}</dt><dd>{t(`cloudSpeech.train.${state.route.training}`)}</dd>
          </dl>
          <p>{t("consultation.cloud.keeps")}</p>
          <div className={styles.actions}>
            <button type="button" className="button button-glass" onClick={close}>{t("consultation.remote.notNow")}</button>
            <button type="button" className="button button-primary" onClick={() => void send(state.route)}>{t("consultation.remote.send")}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
