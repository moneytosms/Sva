"use client";

import type { JSX } from "react";
import type { Place } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { pharmacy } from "@/lib/civic/categories/pharmacy";

export function PharmacyDetails({ place }: { place: Place }): JSX.Element | null {
  const t = useT();
  if (place.category === "jan_aushadhi") return <p>{t("placesPharmacy.kendra")}</p>;
  if (place.category !== "pharmacy_24x7") return null;
  return (
    <p>{place.hours?.trim()
      ? t("placesPharmacy.hours", { sourceTitle: place.sourceTitle })
      : t("placesPharmacy.unknown")}</p>
  );
}

export function PharmacyHandoffs(): JSX.Element {
  const t = useT();
  return (
    <div className="stack">
      <div>
        <a className="button" href={pharmacy.handoffs[0].url} target="_blank" rel="noopener noreferrer">
          {t("placesPharmacy.locator")}
        </a>
        <p className="hint">{t("placesPharmacy.external")}</p>
      </div>
    </div>
  );
}
