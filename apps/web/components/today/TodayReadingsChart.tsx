"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDate, formatDateTime } from "@/lib/i18n/t";
import {
  chartGeometry,
  groupReadings,
  MIN_CHART_POINTS,
  type ReadingEntry,
  type ReadingSeries,
} from "@/lib/plan/readings";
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

function PairedSparkline({
  series,
  timeZone,
}: {
  series: ReadingSeries;
  timeZone: string;
}) {
  const t = useT();
  const locale = useLocale();
  const pairs = series.points
    .flatMap((p) => (p.values === null ? [] : [{ ...p, values: p.values }]))
    .sort((a, b) => a.at - b.at);
  if (pairs.length < MIN_CHART_POINTS) return null;

  const min = Math.min(...pairs.map((p) => Math.min(p.values[0], p.values[1])));
  const max = Math.max(...pairs.map((p) => Math.max(p.values[0], p.values[1])));
  const span = max - min;
  const lo = span === 0 ? min - 1 : min - span * 0.1;
  const hi = span === 0 ? max + 1 : max + span * 0.1;
  const innerW = SPARK_BOX.width - SPARK_BOX.padding * 2;
  const innerH = SPARK_BOX.height - SPARK_BOX.padding * 2;
  const t0 = pairs[0].at;
  const t1 = pairs[pairs.length - 1].at;

  const marks = pairs.map((p) => {
    const upper = Math.max(p.values[0], p.values[1]);
    const lower = Math.min(p.values[0], p.values[1]);
    return {
      x: SPARK_BOX.padding + (t1 === t0 ? innerW / 2 : ((p.at - t0) / (t1 - t0)) * innerW),
      yUpper: SPARK_BOX.padding + (1 - (upper - lo) / (hi - lo)) * innerH,
      yLower: SPARK_BOX.padding + (1 - (lower - lo) / (hi - lo)) * innerH,
    };
  });

  const upperPath = marks
    .map((m, i) => `${i === 0 ? "M" : "L"}${m.x.toFixed(2)} ${m.yUpper.toFixed(2)}`)
    .join(" ");
  const lowerPath = marks
    .map((m, i) => `${i === 0 ? "M" : "L"}${m.x.toFixed(2)} ${m.yLower.toFixed(2)}`)
    .join(" ");

  const minPoint = pairs.find((p) => Math.min(p.values[0], p.values[1]) === min);
  const maxPoint = pairs.find((p) => Math.max(p.values[0], p.values[1]) === max);
  const first = formatDate(new Date(t0), locale, timeZone);
  const last = formatDate(new Date(t1), locale, timeZone);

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
        count: pairs.length,
      })}
      focusable="false"
    >
      {marks.map((m, i) => (
        <line
          key={`c-${i}`}
          className={styles.pairConnector}
          x1={m.x}
          y1={m.yUpper}
          x2={m.x}
          y2={m.yLower}
        />
      ))}
      <path className={styles.pairLower} d={lowerPath} />
      <path className={styles.pairUpper} d={upperPath} />
      {marks.map((m, i) => (
        <g key={`p-${i}`}>
          <circle
            className={styles.dot}
            cx={m.x}
            cy={m.yUpper}
            r={i === marks.length - 1 ? 3 : 2.25}
          />
          <circle
            className={styles.dotLower}
            cx={m.x}
            cy={m.yLower}
            r={i === marks.length - 1 ? 3 : 2.25}
          />
        </g>
      ))}
      <text className={styles.label} x={SPARK_BOX.padding} y={11}>
        {maxPoint?.valueRaw ?? max} {series.unit}
      </text>
      <text className={styles.label} x={SPARK_BOX.padding} y={89}>
        {minPoint?.valueRaw ?? min} {series.unit}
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
  const pairedPoints = selected
    ? selected.points.flatMap((p) => (p.values === null ? [] : [{ ...p, values: p.values }]))
    : [];
  const showPairedChart = !selected?.chartable && pairedPoints.length >= MIN_CHART_POINTS;
  const hasPair = pairedPoints.length > 0;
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
        <div className={styles.errorBox}>
          <p className={styles.empty} role="alert">{t("today.readings.loadError")}</p>
          <button type="button" className="button button-glass" onClick={() => setRefreshKey((k) => k + 1)}>
            {t("readings.retry")}
          </button>
        </div>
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
          ) : showPairedChart ? (
            <PairedSparkline series={selected} timeZone={active.timezone} />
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
            </>
          )}
        </>
      )}
    </section>
  );
}
