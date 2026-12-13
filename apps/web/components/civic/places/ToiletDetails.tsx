"use client";

import { accessRows, cleanlinessView } from "@/lib/civic/access";
import { toilet } from "@/lib/civic/categories/toilet";
import { isSafeMapsUrl } from "@/lib/civic/maps";
import type { Place } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { AccessibilityList } from "./AccessibilityList";

export function ToiletDetails({ place, today = new Date() }: { place: Place; today?: Date }) {
  const t = useT();
  const rows = accessRows(place.accessibility);
  const report = cleanlinessView(place.cleanliness, today);
  return (
    <>
      <AccessibilityList rows={rows} />
      <p>{report.kind === "observed" ? (
        <a href={report.sourceUrl} target="_blank" rel="noopener noreferrer">
          {t("placesToilet.report", { date: report.observed, source: report.sourceTitle })}
        </a>
      ) : t("placesToilet.noReport")}</p>
      {place.phone && rows.some((row) => row.value === "unknown") && (
        <p>{t("placesToilet.call", { phone: place.phone })}</p>
      )}
    </>
  );
}

export function ToiletHandoffs() {
  const t = useT();
  const url = toilet.handoffs[0]?.url;
  if (!url || !isSafeMapsUrl(url)) return null;
  return (
    <a className="button" href={url} target="_blank" rel="noopener noreferrer">
      {t("placesToilet.search")}
    </a>
  );
}
