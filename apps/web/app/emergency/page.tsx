"use client";

import { CardScreen } from "@/components/emergency/CardScreen";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/shell/AppShell";
import { useT } from "@/lib/i18n/context";

export default function EmergencyPage() {
  const t = useT();
  return (
    <>
      <div className="no-print">
        <PageHeader title={t("visit.emergency.heading")} />
        <p className="hint">{t("visit.emergency.pageSubtitle")}</p>
      </div>
      <Onboarding>
        <div className="card glass">
          <CardScreen />
        </div>
      </Onboarding>
    </>
  );
}
