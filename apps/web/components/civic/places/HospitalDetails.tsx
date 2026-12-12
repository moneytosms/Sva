"use client";

import type { JSX } from "react";
import type { Place } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";

// Only a documented yes is shown as a yes. An absent or unknown claim reads as not confirmed, never as available.
export function HospitalDetails({ place }: { place: Place }): JSX.Element | null {
  const t = useT();
  const claim = place.emergencyDepartment;
  if (claim?.value === "yes" && claim.sourceUrl && claim.checked) {
    return (
      <p>
        {t("places.ed.yes", { source: new URL(claim.sourceUrl).hostname, date: claim.checked })}{" "}
        <a href={claim.sourceUrl} target="_blank" rel="noopener noreferrer">{t("places.openSource")}</a>
      </p>
    );
  }
  if (claim?.value === "no") return <p>{t("places.ed.no")}</p>;
  return <p className="hint">{t("places.ed.unknown")}</p>;
}

export function HospitalHandoffs(): JSX.Element | null {
  return null;
}
