"use client";

import type { CardRow } from "@/lib/emergency/card";
import { useT } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";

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
        <dl className="emergency-details">
          {rows.map(({ field, label, value }, index) => (
            <div key={`${field}:${index}`}>
              <dt className="row-meta" lang={cardLocale}>
                {label}
              </dt>
              <dd className="emergency-row-value" lang={cardLocale}>
                {value}
              </dd>
              {onReadRow && (
                <dd className="emergency-play no-print">
                  <button
                    type="button"
                    className="link-button"
                    disabled={readBusy}
                    aria-label={t("visit.emergency.readAloudAria", { label })}
                    onClick={() => onReadRow(label, value)}
                  >
                    {t("visit.emergency.readAloud")}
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
