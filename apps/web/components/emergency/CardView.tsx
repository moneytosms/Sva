"use client";

import { HeartPulse, Volume2 } from "lucide-react";
import type { CardRow } from "@/lib/emergency/card";
import { useT } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";
import styles from "./CardView.module.css";

export type PrintSize = "a6" | "wallet" | null;

export function CardView({
  rows,
  cardLocale,
  title,
  subtitle,
  notice,
  printSize = null,
  onReadRow,
  readBusy = false,
}: {
  rows: CardRow[];
  cardLocale: LocaleCode;
  title: string;
  subtitle?: string;
  notice?: string;
  printSize?: PrintSize;
  onReadRow?: (row: CardRow) => void;
  readBusy?: boolean;
}) {
  const t = useT();
  const printClass = printSize === "a6" ? "print-a6" : printSize === "wallet" ? "print-wallet" : "";
  // Name and blood group lead the card; every other row keeps its order below.
  const nameRow = rows.find((row) => row.field === "name");
  const bloodRow = rows.find((row) => row.field === "bloodGroup");
  const rest = rows.filter((row) => row !== nameRow && row !== bloodRow);

  const readButton = (row: CardRow) =>
    onReadRow && (
      <button
        type="button"
        className={`no-print ${styles.readIconBtn}`}
        disabled={readBusy}
        aria-label={t("visit.emergency.readAloudAria", { label: row.label })}
        title={t("visit.emergency.readAloud")}
        onClick={() => onReadRow(row)}
      >
        <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    );

  return (
    <div className={`emergency-card-surface emergency-print-surface ${styles.card} ${printClass}`.trim()}>
      <div className={`emergency-card-banner ${styles.banner}`}>
        <span className={styles.badge} lang={subtitle ? cardLocale : undefined}>
          <HeartPulse size={15} strokeWidth={2} aria-hidden="true" />
          {subtitle ?? t("visit.emergency.medicalId")}
        </span>
        <h3 className={`emergency-card-title ${styles.cardTitle}`} lang={cardLocale}>
          {title}
        </h3>
      </div>
      {rows.length > 0 ? (
        <>
          {(nameRow || bloodRow) && (
            <div className={styles.hero}>
              {nameRow && (
                <div className={styles.heroName}>
                  <span className={`row-meta ${styles.heroLabel}`} lang={cardLocale}>
                    {nameRow.label}
                  </span>
                  <span className={styles.nameValue} lang={cardLocale}>
                    {nameRow.value}
                  </span>
                  {readButton(nameRow)}
                </div>
              )}
              {bloodRow && (
                <div className={styles.blood}>
                  <span className={styles.bloodLabel} lang={cardLocale}>
                    {bloodRow.label}
                  </span>
                  <span className={styles.bloodValue} lang={cardLocale}>
                    {bloodRow.value}
                  </span>
                  {readButton(bloodRow)}
                </div>
              )}
            </div>
          )}
          {rest.length > 0 && (
            <dl className={`emergency-details ${styles.details}`}>
              {rest.map((row, index) => (
                <div key={`${row.field}:${index}`} className={styles.detailRow}>
                  <dt className={`row-meta ${styles.detailTerm}`} lang={cardLocale}>
                    {row.label}
                  </dt>
                  <dd className={`emergency-row-value ${styles.detailValue}`} lang={cardLocale}>
                    {row.value}
                  </dd>
                  {onReadRow && <dd className={`emergency-play no-print ${styles.detailPlay}`}>{readButton(row)}</dd>}
                </div>
              ))}
            </dl>
          )}
        </>
      ) : (
        <p className={`hint ${styles.empty}`}>{t("visit.emergency.chooseDetails")}</p>
      )}
      {notice && (
        <p className="row-meta emergency-card-footer" lang={cardLocale}>
          {notice}
        </p>
      )}
    </div>
  );
}

const COMPACT_FIELDS = ["name", "bloodGroup", "allergies", "conditions"] as const;

// ID-card sized summary (85.6 x 54) for the SOS screen. Tapping it toggles the full card, which the parent renders.
export function CompactCard({ rows, cardLocale, expanded, onToggle, controls }: { rows: CardRow[]; cardLocale: LocaleCode; expanded: boolean; onToggle: () => void; controls: string }) {
  const t = useT();
  const shown = COMPACT_FIELDS.map((field) => rows.find((row) => row.field === field)).filter((row): row is CardRow => !!row);
  const contact = rows.find((row) => row.field === "contacts");
  const lines = contact ? [...shown, contact] : shown;
  return (
    <button type="button" className={`emergency-card-surface ${styles.compact}`} aria-expanded={expanded} aria-controls={controls} onClick={onToggle}>
      <span className={styles.compactBody}>
        {lines.map((row) => (
          <span key={row.field} className={row.field === "name" ? styles.compactName : styles.compactLine} lang={cardLocale}>
            {row.field !== "name" && <span className={styles.compactLabel}>{row.label}: </span>}
            {row.value}
          </span>
        ))}
      </span>
      <span className={styles.compactHint}>{expanded ? t("sos.card.collapse") : t("sos.card.expand")}</span>
    </button>
  );
}
