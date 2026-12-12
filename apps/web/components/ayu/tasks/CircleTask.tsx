"use client";

import type { AyuTask } from "@/lib/ayu/tasks";
import { useT } from "@/lib/i18n/context";

export function CircleTask({ task, onDone }: { task: Extract<AyuTask, { kind: "circleStatus" }>; onDone: () => void }) {
  const t = useT();
  void task;
  return (
    <div className="stack">
      <p>{t("ayuCircle.title")}</p>
      <button type="button" className="button" onClick={onDone}>
        {t("today.sheet.close")}
      </button>
    </div>
  );
}
