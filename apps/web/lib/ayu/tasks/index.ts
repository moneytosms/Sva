import { detectCircleQuestion, type CircleQuestion } from "./circle";
import { detectPlanQuestion } from "./plan";
import { detectSelfReport, type SelfReportDraft } from "./selfReport";
import { detectSnooze, type SnoozeRequest } from "./snooze";
import { detectVisitPrep } from "./visitPrep";

export type AyuTask =
  | { kind: "plan" }
  | { kind: "visitPrep" }
  | { kind: "snooze"; request: SnoozeRequest }
  | { kind: "selfReport"; draft: SelfReportDraft }
  | { kind: "circleStatus"; request: CircleQuestion };

// First match wins in this order: snooze, selfReport, circleStatus, visitPrep, plan.
export function detectTask(text: string): AyuTask | null {
  const snooze = detectSnooze(text);
  if (snooze) return { kind: "snooze", request: snooze };

  const draft = detectSelfReport(text);
  if (draft) return { kind: "selfReport", draft };

  const circle = detectCircleQuestion(text);
  if (circle) return { kind: "circleStatus", request: circle };

  if (detectVisitPrep(text)) return { kind: "visitPrep" };
  if (detectPlanQuestion(text)) return { kind: "plan" };

  return null;
}
