"use client";
import { NextFollowUp } from "@/components/FollowUps";
import { OfflineShellStatus } from "@/components/OfflineShellStatus";
import { Onboarding } from "@/components/Onboarding";
import { SinceYesterday } from "@/components/SinceYesterday";
import { PageHeader } from "@/components/shell/AppShell";
import { TodayDate } from "@/components/TodayDate";
import { TodayDoses } from "@/components/TodayDoses";
import { TodayMeasurements } from "@/components/TodayMeasurements";
import { TodayNotes } from "@/components/TodayNotes";
import { TodayQuickActions } from "@/components/today/TodayQuickActions";
import { TodayReadingsChart } from "@/components/today/TodayReadingsChart";
import { CircleSlot } from "@/components/today/slots/CircleSlot";
import { SosSlot } from "@/components/today/slots/SosSlot";
import { useT } from "@/lib/i18n/context";

export default function TodayPage() {
  const t = useT();
  return (
    <>
      <PageHeader eyebrow={<TodayDate />} title={t("today.title")} />
      <CircleSlot />
      <OfflineShellStatus />
      <Onboarding>
        <SosSlot />
        <div className="split">
          <section
            className="card glass day-sheet"
            aria-label={t("today.page.yourDay")}
          >
            <SinceYesterday />
            <TodayDoses />
            <TodayNotes />
          </section>
          <div className="stack">
            <TodayQuickActions />
            <TodayReadingsChart />
            <section
              className="card glass"
              aria-label={t("today.page.comingUp")}
            >
              <NextFollowUp />
              <TodayMeasurements />
            </section>
          </div>
        </div>
      </Onboarding>
    </>
  );
}
