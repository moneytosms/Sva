"use client";

import { FolderOpen, Plus } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { AdherenceStrip } from "@/components/AdherenceStrip";
import { Onboarding } from "@/components/Onboarding";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { PageHeader } from "@/components/shell/AppShell";
import { RefillNudge } from "@/components/RefillNudge";
import { TodayMedications } from "@/components/TodayMedications";
import { ScreenCustomizer } from "@/components/customize/ScreenCustomizer";
import { useT } from "@/lib/i18n/context";
import { useScreenLayout, visibleIds } from "@/lib/layout/screenLayout";

export function MedicinesView() {
  const t = useT();
  const layout = useScreenLayout("medicines");
  const sections: Record<string, ReactNode> = {
    doses: (
      <section className="card glass" aria-label={t("today.medicines.section")}>
        <TodayMedications />
      </section>
    ),
    adherence: (
      <section className="card glass" aria-label={t("adherence.heading")}>
        <AdherenceStrip />
      </section>
    ),
    refills: (
      <section className="card glass" aria-label={t("refills.heading")}>
        <RefillNudge />
      </section>
    ),
  };
  return (
    <>
      <PageHeader title={t("today.medicines.title")}>
        <Link href="/consultation" className="button button-primary">
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("today.medicines.fromConsultation")}
        </Link>
        <Link href="/documents" className="button button-glass">
          <FolderOpen size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("documents.title")}
        </Link>
        <ScreenCustomizer screen="medicines" layout={layout} />
        <AreaHelp area="medicines" />
      </PageHeader>
      <Onboarding>
        <div className="split">
          {visibleIds(layout).map((id) => (
            <Fragment key={id}>{sections[id]}</Fragment>
          ))}
        </div>
      </Onboarding>
    </>
  );
}
