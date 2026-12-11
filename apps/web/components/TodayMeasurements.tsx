"use client";

import { Activity } from "lucide-react";
import { useEffect, useState } from "react";
import type { MeasurementTask } from "@/lib/db/plans";
import type { MessageKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/context";
import { MS_FREQ } from "@/lib/plan/measurement";
import { useProfiles } from "./ProfileProvider";
import { RecordMeasurement } from "./RecordMeasurement";
import { Sheet } from "./ui/Sheet";

const FREQ_KEY: Record<keyof typeof MS_FREQ, MessageKey> = {
  daily: "today.freq.daily",
  twice_daily: "today.freq.twiceDaily",
  weekly: "today.freq.weekly",
};
export function TodayMeasurements() {
  const { active, plans } = useProfiles();
  const t = useT();
  const [list, setList] = useState<{ profileId: string; items: MeasurementTask[] } | null>(null);
  const [loggingTask, setLoggingTask] = useState<MeasurementTask | null>(null);
  const [shownFor, setShownFor] = useState(active?.id);

  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setLoggingTask(null);
  }

  useEffect(() => {
    if (!plans || !active) return;
    let live = true;
    plans.listMeasurementTasks(active.id).then(
      (items) => live && setList({ profileId: active.id, items }),
      () => live && setList({ profileId: active.id, items: [] }),
    );
    return () => {
      live = false;
    };
  }, [plans, active]);

  const items = list && active && list.profileId === active.id ? list.items : [];
  if (items.length === 0) return null;
  return (
    <section className="card glass" aria-label={t("today.measure.toTake")}>
      <h3 className="section-heading">{t("today.measure.toTake")}</h3>
      <ul className="rows">
        {items.map((m) => (
          <li key={m.id} className="row">
            <span className="row-title">{m.metric}</span>
            <span className="state state-ready">
              {t("today.state.confirmed")}
            </span>
            <span className="row-meta">
              {[t(FREQ_KEY[m.frequency]), m.timing].filter(Boolean).join(" · ")}
            </span>
            <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
              <button
                type="button"
                className="button button-glass button-small"
                aria-label={t("today.measure.logAria", { metric: m.metric })}
                onClick={() => setLoggingTask(m)}
              >
                <Activity size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("today.measure.log")}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {loggingTask && (
        <Sheet
          title={t("today.measure.sheetRecord")}
          icon={<Activity size={20} strokeWidth={1.75} />}
          onClose={() => setLoggingTask(null)}
        >
          <RecordMeasurement
            embeddedFormOnly
            initialTaskId={loggingTask.id}
            onDone={() => setLoggingTask(null)}
          />
        </Sheet>
      )}
    </section>
  );
}
