"use client";

import type { AyuTask } from "@/lib/ayu/tasks";
import { CircleTask } from "./CircleTask";
import { PlanTask } from "./PlanTask";
import { SelfReportTask } from "./SelfReportTask";
import { SnoozeTask } from "./SnoozeTask";
import { VisitPrepTask } from "./VisitPrepTask";

export function AyuTaskView({ task, onDone }: { task: AyuTask; onDone: () => void }) {
  switch (task.kind) {
    case "plan":
      return <PlanTask task={task} onDone={onDone} />;
    case "visitPrep":
      return <VisitPrepTask task={task} onDone={onDone} />;
    case "snooze":
      return <SnoozeTask task={task} onDone={onDone} />;
    case "selfReport":
      return <SelfReportTask task={task} onDone={onDone} />;
    case "circleStatus":
      return <CircleTask task={task} onDone={onDone} />;
  }
}
