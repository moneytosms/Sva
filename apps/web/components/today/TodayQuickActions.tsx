"use client";

import { Activity, ClipboardPlus, MapPin } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { RecordMeasurement } from "@/components/RecordMeasurement";
import { RecordSymptom } from "@/components/RecordSymptom";
import { Sheet } from "@/components/ui/Sheet";
import { useT } from "@/lib/i18n/context";
import styles from "./TodayQuickActions.module.css";

type ActiveSheet = "measurement" | "symptom" | null;

export function TodayQuickActions() {
  const { active } = useProfiles();
  const t = useT();
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [shownFor, setShownFor] = useState(active?.id);

  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setActiveSheet(null);
  }

  return (
    <section
      className="card glass"
      aria-label={t("today.quick.aria")}
    >
      <div className={styles.actions}>
        <button
          type="button"
          className="button button-glass button-block"
          onClick={() => setActiveSheet("measurement")}
        >
          <Activity size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("today.quick.logReading")}</span>
        </button>
        <button
          type="button"
          className="button button-glass button-block"
          onClick={() => setActiveSheet("symptom")}
        >
          <ClipboardPlus size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("today.quick.logSymptom")}</span>
        </button>
        {/* Nearby care lives under Help, which phones only reach through Settings; this is its one-tap way in. */}
        <Link href="/help/places/" className={`button button-glass button-block ${styles.full}`}>
          <MapPin size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("civic.hub.placesTitle")}</span>
        </Link>
      </div>

      {activeSheet === "measurement" && (
        <Sheet
          title={t("today.measure.sheetRecord")}
          icon={<Activity size={20} strokeWidth={1.75} />}
          onClose={() => setActiveSheet(null)}
        >
          <RecordMeasurement embeddedFormOnly onDone={() => setActiveSheet(null)} />
        </Sheet>
      )}

      {activeSheet === "symptom" && (
        <Sheet
          title={t("today.symptom.sheetRecord")}
          icon={<ClipboardPlus size={20} strokeWidth={1.75} />}
          onClose={() => setActiveSheet(null)}
        >
          <RecordSymptom embeddedFormOnly onDone={() => setActiveSheet(null)} />
        </Sheet>
      )}
    </section>
  );
}
