"use client";

import {
  ChartLine,
  ChevronRight,
  FileText,
  FolderOpen,
  HeartPulse,
  Inbox,
  MessagesSquare,
} from "lucide-react";
import Link from "next/link";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/shell/AppShell";
import { TodayMeasurements } from "@/components/TodayMeasurements";
import { TodayNotes } from "@/components/TodayNotes";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

type RecordLink = {
  href: string;
  icon: typeof MessagesSquare;
  titleKey: MessageKey;
  metaKey: MessageKey;
};

const TIMELINE_LINKS: readonly RecordLink[] = [
  {
    href: "/consultation",
    icon: MessagesSquare,
    titleKey: "shell.records.consultationsTitle",
    metaKey: "shell.records.consultationsMeta",
  },
  {
    href: "/summary",
    icon: FileText,
    titleKey: "shell.records.summaryTitle",
    metaKey: "shell.records.summaryMeta",
  },
];

const VAULT_LINKS: readonly RecordLink[] = [
  {
    href: "/documents",
    icon: FolderOpen,
    titleKey: "shell.records.documentsTitle",
    metaKey: "shell.records.documentsMeta",
  },
  {
    href: "/readings",
    icon: ChartLine,
    titleKey: "shell.records.readingsTitle",
    metaKey: "shell.records.readingsMeta",
  },
  {
    href: "/inbox",
    icon: Inbox,
    titleKey: "shell.records.inboxTitle",
    metaKey: "shell.records.inboxMeta",
  },
  {
    href: "/emergency",
    icon: HeartPulse,
    titleKey: "shell.records.emergencyTitle",
    metaKey: "shell.records.emergencyMeta",
  },
];

function RecordLinkList({ links }: { links: readonly RecordLink[] }) {
  const t = useT();
  return (
    <ul className="link-cards">
      {links.map(({ href, icon: Icon, titleKey, metaKey }) => (
        <li key={href}>
          <Link href={href} className="link-card glass">
            <span className="link-card-icon" aria-hidden="true">
              <Icon size={20} strokeWidth={1.75} />
            </span>
            <span className="link-card-text">
              <span className="row-title">{t(titleKey)}</span>
              <span className="row-meta">{t(metaKey)}</span>
            </span>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="link-card-chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function HistoryPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("shell.records.title")} />
      <Onboarding>
        <section aria-labelledby="records-timeline-heading">
          <h2 id="records-timeline-heading" className="section-heading">
            {t("shell.records.timelineTitle")}
          </h2>
          <RecordLinkList links={TIMELINE_LINKS} />
          <section className="card glass" aria-label={t("shell.records.tasksAria")}>
            <TodayMeasurements />
            <TodayNotes />
          </section>
        </section>
        <section className="section" aria-labelledby="records-vault-heading">
          <h2 id="records-vault-heading" className="section-heading">
            {t("shell.records.vaultTitle")}
          </h2>
          <RecordLinkList links={VAULT_LINKS} />
        </section>
      </Onboarding>
    </>
  );
}
