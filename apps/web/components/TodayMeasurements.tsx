"use client";

import { useEffect, useState } from "react";
import type { MeasurementTask } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { MS_FREQ } from "@/lib/plan/measurement";
import { useProfiles } from "./ProfileProvider";

export function TodayMeasurements() {
  const { active, plans } = useProfiles();
  const t = useT();
  const [list, setList] = useState<{ profileId: string; items: MeasurementTask[] } | null>(null);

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
    <>
      <h3 className="section-heading">{t("today.measureList.heading")}</h3>
      <ul className="rows">
        {items.map((m) => (
          <li key={m.id} className="row">
            <span className="row-title">{m.metric}</span>
            <span className="state state-ready">{t("today.measureList.confirmed")}</span>
            <span className="row-meta">{[MS_FREQ[m.frequency], m.timing].filter(Boolean).join(" · ")}</span>
            <span className="row-meta">{t("today.measureList.noUnit")}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
