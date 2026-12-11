"use client";

import { Inbox, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { type InboxItem, type InboxRouteTargetValue } from "@/lib/db/inbox";
import { MAX_QUESTION_CHARS } from "@/lib/ayu/ask";
import { formatDateTime } from "@/lib/i18n/t";
import { useLocale, useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { isUrgent } from "@/lib/plan/urgent";
import { StaleSessionError } from "@/lib/session/session";
import { useCapability } from "@/lib/status/useCapability";
import { AskAyu } from "../ayu/AskAyu";
import { LANG } from "../consultation/labels";
import { useProfiles, useSession } from "../ProfileProvider";
import { PageHeader } from "../shell/AppShell";
import { EmptyState, LoadingState } from "../ui/StateView";
import { Sheet } from "../ui/Sheet";
import { AddToInbox } from "./AddToInbox";
import styles from "./InboxOverhaul.module.css";
import { ConsultationPanel, SymptomPanel, Urgent } from "./RoutePanels";

const SOURCE: Record<InboxItem["source"], MessageKey> = {
  voice_note: "inbox.source.voice_note",
  file: "inbox.source.file",
  text: "inbox.source.text",
  telegram: "inbox.source.telegram",
};
const STATUS: Record<InboxItem["status"], MessageKey> = {
  received: "inbox.status.received",
  transcribing: "inbox.status.transcribing",
  ready: "inbox.status.ready",
  routed: "inbox.status.routed",
  failed: "inbox.status.failed",
};
const PLACE: Record<InboxItem["processingPlace"], MessageKey> = {
  device: "inbox.item.place.device",
  local: "inbox.item.place.local",
  cloud: "inbox.item.place.cloud",
};
const ROUTED: Record<InboxRouteTargetValue, MessageKey> = {
  consultation: "inbox.routedTo.consultation",
  symptom: "inbox.routedTo.symptom",
  ayu: "inbox.routedTo.ayu",
};

export function InboxHeader() {
  const t = useT();
  return <PageHeader title={t("inbox.title")} />;
}

export function InboxView() {
  const t = useT();
  const { status, active, inbox, session: manager } = useProfiles();
  const session = useSession();
  if (status === "loading") return <LoadingState lines={4} />;
  if (status === "unavailable" || !inbox)
    return (
      <p className="notice" role="alert">
        {t("inbox.storage")}
      </p>
    );
  if (!active) return <p className="empty">{t("inbox.empty.profile")}</p>;
  // A new session (profile switch) remounts everything, which drops drafts and any upload in flight.
  return <Inner key={session.id} profileId={active.id} timezone={active.timezone} manager={manager} />;
}

type InnerProps = { profileId: string; timezone: string; manager: ReturnType<typeof useProfiles>["session"] };

function Inner({ profileId, timezone, manager }: InnerProps) {
  const t = useT();
  const locale = useLocale();
  const { inbox } = useProfiles();
  const session = useSession();
  const cap = useCapability();
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [version, setVersion] = useState(0);
  const [panel, setPanel] = useState<{ id: string; target: InboxRouteTargetValue } | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let live = true;
    inbox?.list(profileId).then(
      (r) => live && manager.isCurrent(session) && (setItems(r), setError(null)),
      () => live && setError("inbox.list.error"),
    );
    return () => {
      live = false;
    };
  }, [inbox, profileId, manager, session, version]);

  const reload = useCallback(() => setVersion((n) => n + 1), []);
  useEffect(() => manager.onCommit(reload), [manager, reload]);

  const discard = async (id: string) => {
    if (!inbox) return;
    try {
      await manager.commit(session, (pid) => inbox.remove(pid, id));
      setPanel(null);
      reload();
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setError("inbox.item.error");
    }
  };

  const open = async (item: InboxItem, target: InboxRouteTargetValue) => {
    setPanel({ id: item.id, target });
    if (target !== "ayu" || !inbox) return;
    try {
      await manager.commit(session, (pid) => inbox.markRouted(pid, item.id, "ayu"));
      reload();
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setError("inbox.item.error");
    }
  };

  const urgent = (items ?? []).some((i) => isUrgent(i.text));

  return (
    <>
      <section className={`card glass ${styles.listPane}`} aria-labelledby="inbox-list-heading">
        <div className={styles.listBar}>
          <h2 id="inbox-list-heading" className="section-heading">
            {t("inbox.list.heading")}
          </h2>
          <button type="button" className={`button button-primary button-large ${styles.addButton}`} onClick={() => setAdding(true)}>
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            {t("inbox.add.heading")}
          </button>
        </div>
        {urgent && <Urgent />}
        {error && (
          <div className="notice" role="alert">
            <p>{t(error)}</p>
            <button type="button" className={`button button-glass ${styles.touch}`} onClick={reload}>
              {t("ux.error.retry")}
            </button>
          </div>
        )}
        {items === null ? (
          !error && <LoadingState lines={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Inbox size={24} strokeWidth={1.5} />}
            title={t("inbox.list.empty")}
            body={t("inbox.empty.body")}
            action={
              <button type="button" className={`button button-primary ${styles.touch}`} onClick={() => setAdding(true)}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                {t("inbox.add.heading")}
              </button>
            }
          />
        ) : (
          <ul className="rows">
            {items.map((item) => (
              <li key={item.id} className={`row ${styles.inboxRow}`}>
                <span className="row-title">{t(SOURCE[item.source])}</span>
                <span className="state">{t(item.routedTo ? ROUTED[item.routedTo] : STATUS[item.status])}</span>
                <span className="row-meta">
                  {t("inbox.item.received", { when: formatDateTime(item.receivedAt, locale, timezone) })} · {t(PLACE[item.processingPlace])}
                </span>
                <blockquote className="evidence" lang={LANG[item.locale]}>
                  {item.text}
                </blockquote>
                {panel?.id === item.id && (
                  <div className={styles.routePanel}>
                    {panel.target === "consultation" && <ConsultationPanel item={item} onDone={reload} onClose={() => setPanel(null)} />}
                    {panel.target === "symptom" && <SymptomPanel item={item} onDone={reload} onClose={() => setPanel(null)} />}
                    {panel.target === "ayu" && (
                      <AskAyu key={`${session.id}:${item.id}`} initialQuestion={item.text.slice(0, MAX_QUESTION_CHARS)} sttReady={cap.stt} ttsReady={cap.tts} onClose={() => setPanel(null)} />
                    )}
                  </div>
                )}
                <div className={`actions ${styles.routeActions}`}>
                  <button type="button" className="button button-glass button-small" onClick={() => void open(item, "consultation")}>
                    {t("inbox.route.consultation")}
                  </button>
                  <button type="button" className="button button-glass button-small" onClick={() => void open(item, "symptom")}>
                    {t("inbox.route.symptom")}
                  </button>
                  <button type="button" className="button button-glass button-small" onClick={() => void open(item, "ayu")}>
                    {t("inbox.route.ayu")}
                  </button>
                  <button type="button" className="button button-ghost button-small" onClick={() => void discard(item.id)}>
                    {t("inbox.route.discard")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {adding && (
        <Sheet title={t("inbox.add.heading")} icon={<Plus size={20} strokeWidth={1.75} />} onClose={() => setAdding(false)}>
          <AddToInbox
            embedded
            onAdded={() => {
              reload();
              setAdding(false);
              toast(t("inbox.added"));
            }}
          />
        </Sheet>
      )}
    </>
  );
}
