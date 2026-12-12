"use client";

import type { AyuTask } from "@/lib/ayu/tasks";
import { useT } from "@/lib/i18n/context";

export function SnoozeTask({ task, onDone }: { task: Extract<AyuTask, { kind: "snooze" }>; onDone: () => void }) {
  const t = useT();
  void task;
  return (
    <div className="stack">
      <p>{t("ayuSnooze.title")}</p>
      <button type="button" className="button" onClick={onDone}>
        {t("today.sheet.close")}
      </button>
    </div>
  );
}
