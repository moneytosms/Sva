"use client";

import { FolderOpen, Plus } from "lucide-react";
import Link from "next/link";
import { AdherenceStrip } from "@/components/AdherenceStrip";
import { Onboarding } from "@/components/Onboarding";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { PageHeader } from "@/components/shell/AppShell";
import { RefillNudge } from "@/components/RefillNudge";
import { TodayMedications } from "@/components/TodayMedications";
import { useT } from "@/lib/i18n/context";

export function MedicinesView() {
  const t = useT();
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
        <AreaHelp area="medicines" />
      </PageHeader>
      <Onboarding>
        <div className="split">
          <section className="card glass" aria-label={t("today.medicines.section")}>
            <TodayMedications />
          </section>
          <div className="stack">
            <section className="card glass" aria-label={t("adherence.heading")}>
              <AdherenceStrip />
            </section>
            <section className="card glass" aria-label={t("refills.heading")}>
              <RefillNudge />
            </section>
          </div>
        </div>
      </Onboarding>
    </>
  );
}
