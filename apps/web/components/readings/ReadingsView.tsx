"use client";

import { Activity } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { RecordMeasurement } from "@/components/RecordMeasurement";
import { PageHeader } from "@/components/shell/AppShell";
import { Sheet } from "@/components/ui/Sheet";
import { formatDate } from "@/lib/i18n/t";
import { useLocale, useT } from "@/lib/i18n/context";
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
  const locale = useLocale();
  const { active, observations, session } = useProfiles();
  const current = useSession();
  const [list, setList] = useState<{ profileId: string; items: ReadingEntry[]; error: boolean } | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [pick, setPick] = useState(0);
  const [shownFor, setShownFor] = useState(active?.id);

  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setLogOpen(false);
    setPick(0);
  }

  useEffect(() => {
    if (!observations || !active) return;
    const profileId = active.id;
    observations.list(profileId).then(
      (items) => session.isCurrent(current) && setList({ profileId, items, error: false }),
      () => session.isCurrent(current) && setList({ profileId, items: [], error: true }),
    );
  }, [observations, active, session, current, refreshKey]);

  if (!active) return null;
  if (!list || list.profileId !== active.id) {
    return (
      <div role="status" aria-label={t("readings.loading")}>
        <div className={styles.skeleton} />
      </div>
    );
  }
  const items = list.items;

  if (list.error) {
    return (
      <section className={`card glass ${styles.empty}`}>
        <p className="hint" role="alert">{t("readings.loadError")}</p>
        <button type="button" className="button button-primary" onClick={() => setRefreshKey((k) => k + 1)}>
          {t("readings.retry")}
        </button>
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

  const logButton = (
    <button type="button" className="button button-primary" onClick={() => setLogOpen(true)}>
      <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
      {t("readings.logReading")}
    </button>
  );

  if (items.length === 0) {
    return (
      <>
        <section className={`card glass ${styles.empty}`}>
          <h2 className="section-heading">{t("readings.empty.heading")}</h2>
          <div className="actions">
            {logButton}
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
  const s = series[Math.min(pick, series.length - 1)];
  const latest = s.points[s.points.length - 1];
  return (
    <>
      <div className={styles.toolbar}>
        <fieldset className={styles.tabs}>
          <legend className="visually-hidden">{t("readings.metrics")}</legend>
          {series.map((x, i) => (
            <button
              key={i}
              type="button"
              className={styles.tab}
              aria-pressed={x === s}
              onClick={() => setPick(i)}
            >
              {t("readings.series.heading", { metric: x.metric, unit: x.unit })}
            </button>
          ))}
        </fieldset>
        {logButton}
      </div>
      <section className={`card glass ${styles.panel}`} aria-labelledby="readings-series">
        <div>
          <h2 id="readings-series" className="section-heading">
            {t("readings.series.heading", { metric: s.metric, unit: s.unit })}
          </h2>
          <p className={styles.latest}>
            <span className={styles.latestLabel}>{formatDate(latest.measuredAt, locale, active.timezone)}</span>
            <span className={styles.latestValue}>{latest.valueRaw} {latest.unit}</span>
          </p>
          {s.chartable ? (
            <ReadingChart metric={s.metric} unit={s.unit} points={s.points} timeZone={active.timezone} />
          ) : null}
        </div>
        <div>
          <ReadingList key={`${s.metric}-${s.unit}`} points={s.points} timeZone={active.timezone} />
        </div>
      </section>
      {sheet}
    </>
  );
}
