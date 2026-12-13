"use client";

import type { JSX } from "react";
import type { Place } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { bloodCentre } from "@/lib/civic/categories/bloodCentre";

export function BloodCentreDetails({ place }: { place: Place }): JSX.Element | null {
  const t = useT();
  return place.category === "blood_centre" ? <p>{t("placesBlood.notice")}</p> : null;
}

export function BloodCentreHandoffs(): JSX.Element {
  const t = useT();
  return (
    <div className="stack">
      <div>
        <a className="button" href={bloodCentre.handoffs[0].url} target="_blank" rel="noopener noreferrer">
          {t("placesBlood.lookup")}
        </a>
        <p className="hint">{t("placesBlood.external")}</p>
      </div>
      <div>
        <a className="button" href={bloodCentre.handoffs[1].url} target="_blank" rel="noopener noreferrer">
          {t("placesBlood.kerala")}
        </a>
        <p className="hint">{t("placesBlood.external")}</p>
      </div>
    </div>
  );
}
