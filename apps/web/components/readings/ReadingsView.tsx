"use client";

import { Activity } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { RecordMeasurement } from "@/components/RecordMeasurement";
import { PageHeader } from "@/components/shell/AppShell";
import { Sheet } from "@/components/ui/Sheet";
import { useT } from "@/lib/i18n/context";
import { groupReadings, type ReadingEntry } from "@/lib/plan/readings";
import { ReadingChart } from "./ReadingChart";
import { ReadingList } from "./ReadingList";
import styles from "./readings.module.css";

export function ReadingsHeader() {
  const t = useT();
  return <PageHeader title={t("readings.title")} />;
}

export function ReadingsView() {
  const t = useT();
  const { active, observations, session } = useProfiles();
  const current = useSession();
  const [list, setList] = useState<{ profileId: string; items: ReadingEntry[]; error: boolean } | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [shownFor, setShownFor] = useState(active?.id);

  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setLogOpen(false);
  }

  useEffect(() => {
    if (!observations || !active) return;
    const profileId = active.id;
    observations.list(profileId).then(
      (items) => session.isCurrent(current) && setList({ profileId, items, error: false }),
      () => session.isCurrent(current) && setList({ profileId, items: [], error: true }),
    );
  }, [observations, active, session, current, refreshKey]);

  if (!active || !list || list.profileId !== active.id) return null;
  const items = list.items;

  if (list.error) {
    return (
      <section className={`card glass ${styles.empty}`}>
        <p className="hint">{t("readings.loadError")}</p>
      </section>
    );
  }

  const sheet = logOpen && (
    <Sheet
      title={t("today.measure.sheetRecord")}
      icon={<Activity size={20} strokeWidth={1.75} />}
      onClose={() => setLogOpen(false)}
    >
      <RecordMeasurement
        embeddedFormOnly
        onDone={() => {
          setLogOpen(false);
          setRefreshKey((k) => k + 1);
        }}
      />
    </Sheet>
  );

  if (items.length === 0) {
    return (
      <>
        <section className={`card glass ${styles.empty}`}>
          <h2 className="section-heading">{t("readings.empty.heading")}</h2>
          <p className="hint">{t("readings.empty.text")}</p>
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => setLogOpen(true)}>
              <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("readings.logReading")}
            </button>
            <Link href="/" className="button button-glass">
              {t("readings.empty.action")}
            </Link>
          </div>
        </section>
        {sheet}
      </>
    );
  }

  const series = groupReadings(items);
  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.intro}>{t("readings.intro")}</p>
        <button type="button" className="button button-primary" onClick={() => setLogOpen(true)}>
          <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("readings.logReading")}
        </button>
      </div>
      <div className={styles.seriesGrid}>
        {series.map((s, i) => (
          <section key={i} className={`card glass ${styles.series}`} aria-labelledby={`readings-series-${i}`}>
            <h2 id={`readings-series-${i}`} className="section-heading">
              {t("readings.series.heading", { metric: s.metric, unit: s.unit })}
            </h2>
            {s.chartable ? (
              <ReadingChart metric={s.metric} unit={s.unit} points={s.points} timeZone={active.timezone} />
            ) : (
              <p className="hint">{t("readings.chart.hint")}</p>
            )}
            <ReadingList points={s.points} timeZone={active.timezone} />
          </section>
        ))}
      </div>
      {sheet}
    </>
  );
}
