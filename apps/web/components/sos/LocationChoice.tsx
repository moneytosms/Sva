"use client";

import { MapPin } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import styles from "./Sos.module.css";
import type { SosController } from "./useSos";

// Default off. The permission prompt appears only when this button is pressed, never earlier.
export function LocationChoice({ sos }: { sos: SosController }) {
  const t = useT();
  const { location, requestLocation } = sos;
  if (location === "included") return <p role="status" className={styles.locationNote}>{t("sos.location.included")}</p>;
  if (location === "unavailable") return <p role="status" className={styles.locationNote}>{t("sos.location.unavailable")}</p>;
  return (
    <div className={styles.location}>
      <button type="button" className="button button-large" disabled={location === "getting"} onClick={requestLocation}>
        <MapPin size={20} strokeWidth={1.75} aria-hidden="true" />
        {t("sos.location.include")}
      </button>
      {location === "getting" && <p role="status" className={styles.locationNote}>{t("sos.location.getting")}</p>}
    </div>
  );
}
