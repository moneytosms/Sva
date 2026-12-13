"use client";

import type { AccessRow } from "@/lib/civic/access";
import { useT } from "@/lib/i18n/context";

export function AccessibilityList({ rows }: { rows: AccessRow[] }) {
  const t = useT();
  return (
    <dl style={{ overflowWrap: "anywhere" }}>
      {rows.map(({ feature, value, source, checked, sourceUrl }) => (
        <div key={feature}>
          <dt style={{ display: "inline", fontWeight: 600 }}>{t(`placesToilet.${feature}`)}: </dt>
          <dd style={{ display: "inline", margin: 0 }}>
            {t(`placesToilet.${value}`)}
            {source === "google_places" && " (Google Maps)"}
            {source === "sva_checked" && checked && sourceUrl && (
              <> (<a href={sourceUrl} target="_blank" rel="noopener noreferrer">{t("placesToilet.checked", { date: checked })}</a>)</>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
