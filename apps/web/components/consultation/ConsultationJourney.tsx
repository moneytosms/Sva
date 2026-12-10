"use client";

import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import styles from "./ConsultationJourney.module.css";

export type JourneyStep = 0 | 1 | 2;

// Read-only progress for the whole visit: prepare (optional), capture, review.
export function ConsultationJourney({ at }: { at: JourneyStep }) {
  const t = useT();
  const names = [t("consultationFlow.journey.prepare"), t("consultationFlow.journey.capture"), t("consultationFlow.journey.review")];
  return (
    <ol className={styles.journey} aria-label={t("consultationFlow.journey.aria")}>
      {names.map((name, i) => (
        <li key={name} className={styles.step} data-state={i < at ? "done" : i === at ? "current" : "next"} aria-current={i === at ? "step" : undefined}>
          <span className={styles.dot} aria-hidden="true">
            {i < at ? <Check size={16} strokeWidth={2.25} /> : i + 1}
          </span>
          <span className={styles.name}>
            {name}
            {i === 0 && <span className={styles.optional}> ({t("consultationFlow.journey.optional")})</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
