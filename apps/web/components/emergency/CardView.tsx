"use client";

import { Volume2 } from "lucide-react";
import type { CardRow } from "@/lib/emergency/card";
import { useT } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";
import styles from "./EmergencyOverhaul.module.css";

export type PrintSize = "a6" | "wallet" | null;

export function CardView({
  rows,
  cardLocale,
  title,
  notice,
  printSize = null,
  onReadRow,
  readBusy = false,
}: {
  rows: CardRow[];
  cardLocale: LocaleCode;
  title: string;
  notice?: string;
  printSize?: PrintSize;
  onReadRow?: (label: string, value: string) => void;
  readBusy?: boolean;
}) {
  const t = useT();
  const printClass = printSize === "a6" ? "print-a6" : printSize === "wallet" ? "print-wallet" : "";

  return (
    <div className={`emergency-card-surface emergency-print-surface ${printClass}`.trim()}>
      <div className="emergency-card-banner">
        <h3 className="emergency-card-title" lang={cardLocale}>
          {title}
        </h3>
      </div>
      {rows.length > 0 ? (
        <dl className={`emergency-details ${styles.details}`}>
          {rows.map(({ field, label, value }, index) => (
            <div key={`${field}:${index}`} className={styles.detailRow}>
              <dt className={`row-meta ${styles.detailTerm}`} lang={cardLocale}>
                {label}
              </dt>
              <dd className={`emergency-row-value ${styles.detailValue}`} lang={cardLocale}>
                {value}
              </dd>
              {onReadRow && (
                <dd className={`emergency-play no-print ${styles.detailPlay}`}>
                  <button
                    type="button"
                    className={styles.readIconBtn}
                    disabled={readBusy}
                    aria-label={t("visit.emergency.readAloudAria", { label })}
                    title={t("visit.emergency.readAloud")}
                    onClick={() => onReadRow(label, value)}
                  >
                    <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </dd>
              )}
            </div>
          ))}
        </dl>
      ) : (
        <p className="hint">{t("visit.emergency.chooseDetails")}</p>
      )}
      {notice && (
        <p className="row-meta emergency-card-footer" lang={cardLocale}>
          {notice}
        </p>
      )}
    </div>
  );
}
