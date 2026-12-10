"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDate, formatDateTime } from "@/lib/i18n/t";
import { chartGeometry, groupReadings, type ReadingEntry, type ReadingSeries } from "@/lib/plan/readings";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./TodayReadingsChart.module.css";

const SPARK_BOX = { width: 320, height: 92, padding: 18 };
const VIEW_HEIGHT = 112;
const COMPACT_LIST_LIMIT = 4;

type Loaded = {
  profileId: string;
  items: ReadingEntry[];
  error: boolean;
};

function Sparkline({
  series,
  timeZone,
}: {
  series: ReadingSeries;
  timeZone: string;
}) {
  const t = useT();
  const locale = useLocale();
  const gradId = useId();
  const singles = series.points.flatMap((p) => (p.value === null ? [] : [{ ...p, value: p.value }]));
  const geo = chartGeometry(
    singles.map((p) => ({ at: p.at, value: p.value })),
    SPARK_BOX,
  );
  if (!geo || geo.marks.length === 0) return null;

  const minPoint = singles.find((p) => p.value === geo.min);
  const maxPoint = singles.find((p) => p.value === geo.max);
  const first = formatDate(new Date(geo.firstAt), locale, timeZone);
  const last = formatDate(new Date(geo.lastAt), locale, timeZone);
  const baselineY = SPARK_BOX.height - SPARK_BOX.padding;
  const firstMark = geo.marks[0];
  const lastMark = geo.marks[geo.marks.length - 1];
  const areaPath = `${geo.path} L${lastMark.x.toFixed(2)} ${baselineY.toFixed(2)} L${firstMark.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  return (
    <svg
      className={styles.chart}
      width={SPARK_BOX.width}
      height={VIEW_HEIGHT}
      viewBox={`0 0 ${SPARK_BOX.width} ${VIEW_HEIGHT}`}
      role="img"
      aria-label={t("today.readings.chartAria", {
        metric: series.metric,
        unit: series.unit,
        count: singles.length,
      })}
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--sva-primary)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--sva-primary)" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path className={styles.line} d={geo.path} />
      {geo.marks.map((m, i) => (
        <circle
          key={i}
          className={styles.dot}
          cx={m.x}
          cy={m.y}
          r={i === geo.marks.length - 1 ? 3.5 : 2.5}
        />
      ))}
      <text className={styles.label} x={SPARK_BOX.padding} y={11}>
        {maxPoint?.valueRaw ?? geo.max} {series.unit}
      </text>
      <text className={styles.label} x={SPARK_BOX.padding} y={89}>
        {minPoint?.valueRaw ?? geo.min} {series.unit}
      </text>
      <text className={styles.label} x={SPARK_BOX.padding} y={107}>
        {first}
      </text>
      <text className={styles.label} x={SPARK_BOX.width - SPARK_BOX.padding} y={107} textAnchor="end">
        {last}
      </text>
    </svg>
  );
}

export function TodayReadingsChart() {
  const t = useT();
  const locale = useLocale();
  const { active, observations, session } = useProfiles();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState(active?.id);
  const [refreshKey, setRefreshKey] = useState(0);

  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setSelectedKey(null);
  }

  useEffect(() => {
    return session.onCommit(() => setRefreshKey((k) => k + 1));
  }, [session]);

  useEffect(() => {
    if (!observations || !active) return;
    let live = true;
    const sess = session.current();
    session.guard(sess, observations.list(active.id)).then(
      (items) => live && setLoaded({ profileId: active.id, items, error: false }),
      (e) => {
        if (!live || e instanceof StaleSessionError) return;
        setLoaded({ profileId: active.id, items: [], error: true });
      },
    );
    return () => {
      live = false;
    };
  }, [observations, active, session, refreshKey]);

  const items = loaded && active && loaded.profileId === active.id ? loaded.items : null;
  const series = useMemo(() => (items ? groupReadings(items) : []), [items]);

  const metricNameCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of series) {
      const k = s.metric.trim().toLocaleLowerCase();
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [series]);

  if (!active || !loaded || loaded.profileId !== active.id) return null;

  const selected = series.find((s) => s.key === selectedKey) ?? series[0] ?? null;
  const latest = selected ? selected.points[selected.points.length - 1] : null;
  const hasPair = selected ? selected.points.some((p) => p.values !== null) : false;
  const recentEntries = selected ? [...selected.points].reverse().slice(0, COMPACT_LIST_LIMIT) : [];

  return (
    <section className="card glass" aria-label={t("today.readings.heading")}>
      <div className={styles.head}>
        <h2 className="section-heading">{t("today.readings.heading")}</h2>
        <Link href="/readings" className={styles.allLink}>
          {t("today.readings.all")}
        </Link>
      </div>

      {loaded.error ? (
        <p className={styles.empty}>{t("today.readings.loadError")}</p>
      ) : !selected || !latest ? (
        <p className={styles.empty}>{t("today.readings.empty")}</p>
      ) : (
        <>
          {series.length > 1 && (
            <div className={styles.tabs} role="tablist" aria-label={t("today.readings.metricsAria")}>
              {series.map((s) => {
                const duplicateMetric = (metricNameCounts.get(s.metric.trim().toLocaleLowerCase()) ?? 0) > 1;
                const label = duplicateMetric ? `${s.metric} (${s.unit})` : s.metric;
                return (
                  <button
                    key={s.key}
                    type="button"
                    role="tab"
                    aria-selected={s.key === selected.key}
                    className={styles.tab}
                    onClick={() => setSelectedKey(s.key)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div className={styles.latest}>
            <div className={styles.latestMain}>
              {series.length === 1 && (
                <span className={styles.metricName}>{selected.metric}</span>
              )}
              <span className={styles.latestValue}>
                {latest.valueRaw} {latest.unit}
              </span>
            </div>
            <time className={styles.latestTime} dateTime={latest.measuredAt}>
              {formatDateTime(latest.measuredAt, locale, active.timezone)}
            </time>
          </div>

          {selected.chartable ? (
            <Sparkline series={selected} timeZone={active.timezone} />
          ) : (
            <>
              {(hasPair || recentEntries.length > 1) && (
                <ul
                  className={styles.list}
                  aria-label={t("today.readings.recentListAria", { metric: selected.metric })}
                >
                  {recentEntries.map((p, i) => (
                    <li key={i} className={styles.item}>
                      <span className={styles.itemValue}>
                        {p.valueRaw} {p.unit}
                      </span>
                      <time className={styles.itemDate} dateTime={p.measuredAt}>
                        {formatDate(p.measuredAt, locale, active.timezone)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
              {!hasPair && (
                <p className={styles.hint}>{t("today.readings.chartHint")}</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
