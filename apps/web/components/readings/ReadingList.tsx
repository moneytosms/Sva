"use client";

import { useState } from "react";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDate } from "@/lib/i18n/t";
import type { ReadingPoint } from "@/lib/plan/readings";
import styles from "./readings.module.css";

const LIMIT = 6;

// The visible text alternative to the chart, so the numbers are readable without it.
// Points arrive oldest first; the list shows the newest first.
export function ReadingList({ points, timeZone }: { points: ReadingPoint[]; timeZone: string }) {
  const t = useT();
  const locale = useLocale();
  const [all, setAll] = useState(false);
  const newest = [...points].reverse();
  const shown = all ? newest : newest.slice(0, LIMIT);
  return (
    <div>
    <ul className={styles.list}>
      {shown.map((p, i) => (
        <li key={i} className={styles.item}>
          <time className={styles.date} dateTime={p.measuredAt}>{formatDate(p.measuredAt, locale, timeZone)}</time>
          <span className={styles.value}>{p.valueRaw} {p.unit}</span>
          {p.context && <span className={styles.context}>{t("readings.list.context", { context: p.context })}</span>}
        </li>
      ))}
    </ul>
    {newest.length > LIMIT && (
      <button type="button" className={styles.more} aria-expanded={all} onClick={() => setAll((v) => !v)}>
        {all ? t("readings.showFewer") : t("readings.showAll", { count: newest.length })}
      </button>
    )}
    </div>
  );
}
