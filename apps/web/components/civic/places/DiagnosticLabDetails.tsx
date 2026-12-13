"use client";

import type { JSX } from "react";
import type { Place } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { diagnosticLab } from "@/lib/civic/categories/diagnosticLab";

const indiaDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});

export function DiagnosticLabDetails({ place, today = new Date() }: { place: Place; today?: Date }): JSX.Element {
  const t = useT();
  const evidence = place.accreditation;
  let status = <p>{t("placesLab.unknown")}</p>;
  if (evidence) {
    const { certificate, validUntil: date, scopeUrl } = evidence;
    status = date < indiaDate.format(today)
      ? <p>{t("placesLab.expired", { certificate, date })}</p>
      : (
        <p>
          {t("placesLab.valid", { certificate, date })}{" "}
          <a href={scopeUrl} target="_blank" rel="noopener noreferrer">{t("placesLab.scope")}</a>
        </p>
      );
  }
  return <>{status}<p>{t("placesLab.call")}</p></>;
}

export function DiagnosticLabHandoffs(): JSX.Element {
  const t = useT();
  return (
    <div className="stack">
      <div>
        <a className="button" href={diagnosticLab.handoffs[0].url} target="_blank" rel="noopener noreferrer">
          {t("placesLab.search")}
        </a>
        <p className="hint">{t("placesLab.external")}</p>
      </div>
    </div>
  );
}
