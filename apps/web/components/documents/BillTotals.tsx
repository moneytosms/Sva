"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Payer } from "@/lib/db/bills";
import { computeYearlyTotals, type YearlyPayerTotal } from "@/lib/documents/billTotals";
import { useLocale, useT } from "@/lib/i18n/context";
import { StaleSessionError } from "@/lib/session/session";

export function BillTotals({ refreshKey }: { refreshKey: number }) {
  const { bills, session: manager } = useProfiles();
  const session = useSession();
  const locale = useLocale();
  const t = useT();
  const [state, setState] = useState<{ sid: string; totals: YearlyPayerTotal[] | null }>({ sid: "", totals: null });

  useEffect(() => {
    if (!bills || !session.profileId) return;
    let live = true;
    void manager.guard(session, bills.list(session.profileId)).then(
      (rows) => {
        if (live) setState({ sid: session.id, totals: computeYearlyTotals(rows) });
      },
      (error: unknown) => {
        if (live && !(error instanceof StaleSessionError)) setState({ sid: session.id, totals: null });
      },
    );
    return () => { live = false; };
  }, [bills, manager, session, refreshKey]);

  if (state.sid !== session.id) return null;
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "INR" });

  return (
    <section aria-labelledby="bill-totals-title" className="section">
      <h2 id="bill-totals-title" className="section-heading">{t("bills.totals")}</h2>
      <p className="hint">{t("bills.note")}</p>
      {state.totals === null && <p role="alert">{t("bills.loadError")}</p>}
      {state.totals?.length === 0 && <p className="empty-state">{t("bills.empty")}</p>}
      {state.totals?.map((row) => (
        <div key={row.year} className="card">
          <h3>{row.year}</h3>
          <dl className="receipt-fields">
            {Payer.options.map((payer) => (
              <div key={payer} className="receipt-field">
                <dt>{t(`bills.${payer}`)}</dt>
                <dd>{money.format(row.totals[payer])}</dd>
              </div>
            ))}
            <div className="receipt-field">
              <dt>{t("bills.total")}</dt>
              <dd>{money.format(row.overall)}</dd>
            </div>
          </dl>
        </div>
      ))}
    </section>
  );
}
