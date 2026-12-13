"use client";

import { CloudUpload } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import type { CatalogueRoute, Proposal, TranscriptRevision } from "@sva/contracts";
import { proposalFields } from "@sva/contracts";
import type { z } from "zod";
import { Sheet } from "@/components/ui/Sheet";
import { fetchCatalogue } from "@/lib/ayu/routedIntent";
import { activeGrant, type Grant, subscribe } from "@/lib/consent/grants";
import { extractRequest } from "@/lib/consultation/extract";
import type { ConsultationDraft, DraftStore } from "@/lib/consultation/model";
import { extractRouteKey, remoteExtract } from "@/lib/consultation/remoteExtract";
import { extractLocal } from "@/lib/consultation/rules";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Session } from "@/lib/session/session";
import { useProfiles } from "../ProfileProvider";
// Same fact list and button row as the Settings preview, so both consent sheets read alike.
import styles from "../settings/ProcessingConsentSection.module.css";

type Route = z.infer<typeof CatalogueRoute>;

export type RemoteState =
  | { kind: "idle" }
  | { kind: "preview"; revision: TranscriptRevision; route: Route }
  | { kind: "sending"; grantId: string; revision: number }
  | { kind: "result"; grantId: string; revision: number; local: Proposal[]; remote: Proposal[]; dropped: number; processors: string[] }
  | { kind: "failed" }
  | { kind: "unavailable" };

// A result belongs to one grant and one revision: revoking, replacing the grant or editing
// the transcript drops it, so a stale comparison is never shown.
export function visibleResult(state: RemoteState, g: Grant | null, latestRevision: number) {
  return state.kind === "result" && g !== null && g.id === state.grantId && state.revision === latestRevision ? state : null;
}

const KIND: Record<Proposal["kind"], MessageKey> = {
  medication: "consultation.remote.kind.medication",
  follow_up: "consultation.remote.kind.followUp",
  measurement_task: "consultation.remote.kind.measurement",
  note: "consultation.remote.kind.note",
};

// The exact local words each proposal rests on. Values are not restated: the person reads the source.
export function quotesOf(p: Proposal): string[] {
  if (p.kind === "note") return [p.evidence.quote];
  return [...new Set(proposalFields(p).flatMap(([, f]) => (f.status === "present" && f.evidence ? [f.evidence.quote] : [])))];
}

function Proposals({ heading, proposals, lang }: { heading: string; proposals: Proposal[]; lang: string }) {
  const t = useT();
  return (
    <section className="stack">
      <h4 className="field-label">{heading}</h4>
      {proposals.length === 0 ? (
        <p className="hint">{t("consultation.remote.none")}</p>
      ) : (
        <ul className="rows">
          {proposals.map((p) => (
            <li key={p.id} className="row">
              <span className="row-title">{t(KIND[p.kind])}</span>
              <span className="state state-pending">{t("consultation.remote.unverified")}</span>
              {quotesOf(p).map((q) => (
                <blockquote key={q} className="evidence row-meta" lang={lang}>{q}</blockquote>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type Props = { store: DraftStore; draft: ConsultationDraft; profileId: string; session: Session; isCurrent: (s: Session) => boolean };

// Optional cloud extraction for this visit (#366). Shown only when the person turned on
// extraction in Settings. Nothing is sent until they read the preview and press Send;
// results are suggestions beside the device's own, never verified or active.
export function RemoteExtractPreview({ store, draft, profileId, session, isCurrent }: Props) {
  const t = useT();
  const { active } = useProfiles();
  const g = useSyncExternalStore(subscribe, () => activeGrant(profileId, "extraction"), () => null);
  const [state, setState] = useState<RemoteState>({ kind: "idle" });
  if (!g || !active) return null;
  const timezone = active.timezone;
  const shown = visibleResult(state, g, draft.latestRevision);
  const lang = draft.locale;

  const open = async () => {
    const [revisions, catalogue] = await Promise.all([
      store.revisions(profileId, draft.id).catch(() => []),
      fetchCatalogue(session.signal),
    ]);
    if (!isCurrent(session)) return;
    const revision = revisions.at(-1);
    const route = catalogue?.routes.find((r) => r.capability === "extraction" && r.availability === "available" && extractRouteKey(r) === g.route);
    setState(revision && route ? { kind: "preview", revision, route } : { kind: "unavailable" });
  };

  const send = async (revision: TranscriptRevision, route: Route) => {
    let req: ReturnType<typeof extractRequest>;
    try {
      req = extractRequest(revision, crypto.randomUUID(), draft.createdAt, timezone);
    } catch {
      setState({ kind: "failed" });
      return;
    }
    setState({ kind: "sending", grantId: g.id, revision: revision.revision });
    const out = await remoteExtract(req, g, { routeId: route.routeId, version: route.version }, session.signal);
    if (!isCurrent(session)) return;
    if (out.kind === "ok") {
      setState({
        kind: "result", grantId: g.id, revision: revision.revision, local: extractLocal(req).candidates,
        remote: out.proposals, dropped: out.dropped, processors: out.processors,
      });
    } else {
      setState(out.kind === "no_grant" || out.kind === "revoked" ? { kind: "idle" } : { kind: "failed" });
    }
  };

  const close = () => setState({ kind: "idle" });

  return (
    <section className="card glass stack" aria-labelledby="remote-extract-heading">
      <h3 id="remote-extract-heading" className="section-heading">{t("consultation.remote.title")}</h3>
      <p className="hint">{t("consultation.remote.body")}</p>
      {state.kind !== "sending" && (
        <button type="button" className="button button-glass" aria-haspopup="dialog" onClick={() => void open()}>
          <CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" /> {t("consultation.remote.open")}
        </button>
      )}
      {state.kind === "sending" && <p className="hint" role="status">{t("consultation.remote.sending")}</p>}
      {state.kind === "failed" && <p className="notice" role="status">{t("consultation.remote.failed")}</p>}
      {state.kind === "unavailable" && <p className="notice" role="status">{t("consultation.remote.unavailable")}</p>}
      {shown && (
        <div className="stack" aria-live="polite">
          <p className="hint">{t("consultation.remote.compareNote")}</p>
          <Proposals heading={t("consultation.remote.local")} proposals={shown.local} lang={lang} />
          <Proposals heading={t("consultation.remote.from", { provider: shown.processors.join(", ") })} proposals={shown.remote} lang={lang} />
          {shown.dropped > 0 && <p className="hint">{t("consultation.remote.dropped", { count: shown.dropped })}</p>}
        </div>
      )}
      {state.kind === "preview" && (
        <Sheet title={t("consultation.remote.previewTitle")} onClose={close}>
          <dl className={styles.facts}>
            <dt>{t("consultation.remote.where")}</dt><dd>{t("consultation.remote.outside")}</dd>
            <dt>{t("consultation.remote.recipient")}</dt>
            <dd>{state.route.processors.map((p) => p.region ? `${p.name} (${p.region})` : p.name).join(", ")}</dd>
            <dt>{t("consultation.remote.sent")}</dt><dd>{t("consultation.remote.sentText", { n: state.revision.revision })}</dd>
          </dl>
          <ol className="rows" aria-label={t("consultation.remote.textLabel")}>
            {state.revision.segments.map((s) => (
              <li key={s.id} className="row"><p className="segment-text" lang={lang}>{s.text}</p></li>
            ))}
          </ol>
          <div className={styles.actions}>
            <button type="button" className="button button-glass" onClick={close}>{t("consultation.remote.notNow")}</button>
            <button type="button" className="button button-primary" onClick={() => void send(state.revision, state.route)}>
              {t("consultation.remote.send")}
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
