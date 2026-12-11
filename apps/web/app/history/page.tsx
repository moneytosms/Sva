"use client";

import {
  ChartLine,
  FileText,
  FolderOpen,
  HeartPulse,
  Inbox,
  ListChecks,
  MessagesSquare,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Onboarding } from "@/components/Onboarding";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { ScreenCustomizer } from "@/components/customize/ScreenCustomizer";
import { useT } from "@/lib/i18n/context";
import { useScreenLayout, visibleIds } from "@/lib/layout/screenLayout";
import type { MessageKey } from "@/lib/i18n/messages";
import styles from "./records.module.css";

type Counts = { consultations?: number; documents?: number; readings?: number; inboxReview?: number };

type Tile = {
  id: string;
  href: string;
  icon: typeof MessagesSquare;
  titleKey: MessageKey;
  count?: keyof Counts;
  emergency?: boolean;
};

const TILES: readonly Tile[] = [
  { id: "consultations", href: "/consultation", icon: MessagesSquare, titleKey: "shell.records.consultationsTitle", count: "consultations" },
  { id: "documents", href: "/documents", icon: FolderOpen, titleKey: "shell.records.documentsTitle", count: "documents" },
  { id: "readings", href: "/readings", icon: ChartLine, titleKey: "shell.records.readingsTitle", count: "readings" },
  { id: "inbox", href: "/inbox", icon: Inbox, titleKey: "shell.records.inboxTitle", count: "inboxReview" },
  { id: "summary", href: "/summary", icon: FileText, titleKey: "shell.records.summaryTitle" },
  { id: "checklists", href: "/checklists", icon: ListChecks, titleKey: "checklists.title" },
  { id: "emergency", href: "/emergency", icon: HeartPulse, titleKey: "shell.records.emergencyTitle", emergency: true },
];

function useCounts(): Counts {
  const { active, consultations, documents, observations, inbox, session } = useProfiles();
  const [loaded, setLoaded] = useState<{ profileId: string; counts: Counts } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => session.onCommit(() => setRefreshKey((k) => k + 1)), [session]);

  useEffect(() => {
    if (!active) return;
    let live = true;
    const sess = session.current();
    // A failed area just shows no count; the tile still links through.
    const count = <T,>(p: Promise<T[]> | undefined, keep?: (x: T) => boolean) =>
      p ? session.guard(sess, p).then((r) => (keep ? r.filter(keep) : r).length, () => undefined) : Promise.resolve(undefined);
    Promise.all([
      count(consultations?.list(active.id)),
      count(documents?.list(active.id)),
      count(observations?.list(active.id)),
      count(inbox?.list(active.id), (i) => i.status === "ready"),
    ]).then(([c, d, r, i]) => live && setLoaded({ profileId: active.id, counts: { consultations: c, documents: d, readings: r, inboxReview: i } }));
    return () => {
      live = false;
    };
  }, [active, consultations, documents, observations, inbox, session, refreshKey]);

  return loaded && loaded.profileId === active?.id ? loaded.counts : {};
}

export default function HistoryPage() {
  const t = useT();
  const counts = useCounts();
  const layout = useScreenLayout("records");
  // The emergency card is safety content: always shown, last, not customizable.
  const order = visibleIds(layout);
  const tiles = [...order.flatMap((id) => TILES.filter((tile) => tile.id === id)), ...TILES.filter((tile) => tile.emergency)];
  return (
    <>
      <PageHeader title={t("shell.records.title")}>
        <ScreenCustomizer screen="records" layout={layout} />
        <AreaHelp area="history" />
      </PageHeader>
      <Onboarding>
        <ul className={styles.grid} aria-label={t("shell.records.gridAria")}>
          {tiles.map(({ href, icon: Icon, titleKey, count, emergency }) => {
            const n = count ? counts[count] : undefined;
            return (
              <li key={href} className={styles.item}>
                <Link href={href} className={`${styles.tile} glass${emergency ? ` ${styles.emergency}` : ""}`}>
                  <span className={styles.icon} aria-hidden="true">
                    <Icon size={22} strokeWidth={1.75} />
                  </span>
                  <span className={styles.title}>{t(titleKey)}</span>
                  {n !== undefined && n > 0 ? (
                    <span className={styles.count}>
                      {t(count === "inboxReview" ? "shell.records.countReview" : "shell.records.countSaved", { count: n })}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </Onboarding>
    </>
  );
}
