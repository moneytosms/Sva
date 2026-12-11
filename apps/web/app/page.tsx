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
import { CircleWidget } from "@/components/today/widgets/CircleWidget";
import { RefillCountdown } from "@/components/today/widgets/RefillCountdown";
import { WalletRenewals } from "@/components/today/widgets/WalletRenewals";
import { SosSlot } from "@/components/today/slots/SosSlot";
import { TodayCustomizer } from "@/components/today/TodayCustomizer";
import styles from "@/components/today/TodayCustomizer.module.css";
import { EmergencyCardShortcut } from "@/components/EmergencyCard";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { TodayCoach } from "@/components/ux/TodayCoach";
import { useT } from "@/lib/i18n/context";
import { type TodayColumn, type TodayWidgetId, useTodayLayout } from "@/lib/today/layout";

export default function TodayPage() {
  const t = useT();
  const layout = useTodayLayout();

  const widgets: Record<TodayWidgetId, { node: React.ReactNode; card?: string }> = {
    doses: {
      card: t("today.page.yourDay"),
      node: (
        <>
          <SinceYesterday />
          <TodayDoses />
        </>
      ),
    },
    notes: { card: t("today.customize.widget.notes"), node: <TodayNotes /> },
    quick_actions: { node: <TodayQuickActions /> },
    readings: { node: <TodayReadingsChart /> },
    upcoming: {
      card: t("today.page.comingUp"),
      node: <NextFollowUp />,
    },
    // Widgets below render their own card and nothing when they have nothing to show.
    readings_due: { node: <TodayMeasurements /> },
    refills: { node: <RefillCountdown /> },
    circle: { node: <CircleWidget /> },
    renewals: { node: <WalletRenewals /> },
  };

  const column = (side: TodayColumn) => (
    <div className={styles.col}>
      {layout.items.map((item, order) => {
        if (item.column !== side || !item.visible) return null;
        const w = widgets[item.id];
        return (
          <div key={item.id} className={styles.widget} style={{ order }}>
            {w.card ? (
              <section className={`card glass${item.id === "doses" ? " day-sheet" : ""}`} aria-label={w.card}>
                {w.node}
              </section>
            ) : (
              w.node
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader eyebrow={<TodayDate />} title={t("today.title")}>
        <div className={styles.headActions}>
          <SosSlot />
          <EmergencyCardShortcut variant="header" />
          <TodayCustomizer layout={layout} />
          <AreaHelp area="today" />
        </div>
      </PageHeader>
      <OfflineShellStatus />
      <Onboarding>
        <TodayCoach />
        <div className={styles.board}>
          {column("left")}
          {column("right")}
        </div>
      </Onboarding>
    </>
  );
}
