"use client";

import type { ReactNode } from "react";
import styles from "./Skeleton.module.css";

const DEFAULT_WIDTHS = ["40%", "100%", "70%"] as const;

export type SkeletonLinesProps = {
  lines?: number;
  widths?: readonly string[];
  className?: string;
  label?: string;
  /** Set true when nested inside a parent that already announces loading status. */
  decorative?: boolean;
};

export function SkeletonLines({
  lines = 3,
  widths = DEFAULT_WIDTHS,
  className,
  label = "Loading",
  decorative = false,
}: SkeletonLinesProps) {
  const rootClass = className ? `${styles.lines} ${className}` : styles.lines;
  const a11yProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "status" as const, "aria-busy": true as const, "aria-label": label };

  return (
    <div className={rootClass} {...a11yProps}>
      {Array.from({ length: lines }, (_, index) => {
        const width = widths[index % widths.length] ?? "100%";
        return <span key={index} className={styles.line} style={{ width }} aria-hidden="true" />;
      })}
    </div>
  );
}

export type SkeletonCardProps = {
  lines?: number;
  widths?: readonly string[];
  header?: ReactNode;
  className?: string;
  label?: string;
  /** Set true when stacked alongside a primary SkeletonCard that announces loading status. */
  decorative?: boolean;
};

export function SkeletonCard({
  lines = 3,
  widths = DEFAULT_WIDTHS,
  header,
  className,
  label = "Loading",
  decorative = false,
}: SkeletonCardProps) {
  const rootClass = className ? `${styles.card} ${className}` : styles.card;
  const a11yProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "status" as const, "aria-busy": true as const, "aria-label": label };

  return (
    <div className={rootClass} {...a11yProps}>
      {header && <div className={styles.header}>{header}</div>}
      <SkeletonLines lines={lines} widths={widths} decorative />
    </div>
  );
}
