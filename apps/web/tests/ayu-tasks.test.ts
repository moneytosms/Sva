import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { detectTask } from "../lib/ayu/tasks";
import { isUrgent } from "../lib/plan/urgent";
import { MESSAGES } from "../lib/i18n/all";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf-8");

describe("detectTask", () => {
  it("routes each task kind", () => {
    expect(detectTask("snooze my Metformin for 15 minutes")).toEqual({
      kind: "snooze",
      request: { medicine: "Metformin", minutes: 15 },
    });
    expect(detectTask("I took my Metformin")).toEqual({
      kind: "selfReport",
      draft: { kind: "dose", medicine: "Metformin", slot: null, outcome: "taken" },
    });
    expect(detectTask("how is Amma today?")).toEqual({
      kind: "circleStatus",
      request: { name: "Amma" },
    });
    expect(detectTask("prepare for my visit")).toEqual({ kind: "visitPrep" });
    expect(detectTask("what medicines am I taking")).toEqual({ kind: "plan" });
    expect(detectTask("what is due today")).toBeNull();
  });

  it("applies first-match-wins order: snooze, selfReport, circleStatus, visitPrep, plan", () => {
    // snooze beats selfReport, circleStatus, visitPrep, plan
    expect(detectTask("remind me I took my tablet")?.kind).toBe("snooze");
    expect(detectTask("snooze my medicines")?.kind).toBe("snooze");

    // selfReport beats circleStatus, visitPrep, plan
    expect(detectTask("I have fever, how is Amma")?.kind).toBe("selfReport");
    expect(detectTask("I took my medicines")?.kind).toBe("selfReport");

    // circleStatus beats visitPrep and plan
    expect(detectTask("how is Amma, prepare for my visit")?.kind).toBe("circleStatus");
    expect(detectTask("how is Amma and my medicines")?.kind).toBe("circleStatus");

    // visitPrep beats plan
    expect(detectTask("prepare for my visit and show my medicines")?.kind).toBe("visitPrep");
  });
});

describe("AskAyu task routing safety", () => {
  const askAyuSrc = read("components/ayu/AskAyu.tsx");

  it("checks SOS and urgent before detectTask in run", () => {
    const runStart = askAyuSrc.indexOf("const run = async (question: string)");
    const runEnd = askAyuSrc.indexOf("const navigation = ayuNavigation", runStart);
    expect(runStart).toBeGreaterThan(-1);
    expect(runEnd).toBeGreaterThan(runStart);

    const runPrefix = askAyuSrc.slice(runStart, runEnd);
    const sosIdx = runPrefix.indexOf("isSosCommand(");
    const urgentIdx = runPrefix.indexOf("isUrgent(");
    const detectIdx = runPrefix.indexOf("detectTask(");

    expect(sosIdx).toBeGreaterThan(-1);
    expect(urgentIdx).toBeGreaterThan(sosIdx);
    expect(detectIdx).toBeGreaterThan(urgentIdx);
  });

  it("urgent text with a task word is urgent and never opens a task when routed through run", () => {
    const urgentWithTask = "I took my tablet and now I can't breathe";
    // The raw task detector alone matches "I took my tablet", so AskAyu.run must gate it with isUrgent first.
    expect(detectTask(urgentWithTask)?.kind).toBe("selfReport");
    expect(isUrgent(urgentWithTask)).toBe(true);
    expect(askAyuSrc).toContain("if (checked.ok && isUrgent(checked.text)) return interrupt(checked.text);");
  });

  it("assigns a fresh view to each submitted task, including single-dose to ambiguous requests", () => {
    expect(detectTask("I took my Metformin")).toMatchObject({ kind: "selfReport", draft: { medicine: "Metformin" } });
    expect(detectTask("I took my medicines")).toMatchObject({ kind: "selfReport", draft: { medicine: null } });
    expect(askAyuSrc).toContain('setStep({ kind: "task", turnId: ++turnIdRef.current, task });');
    expect(askAyuSrc).toContain('<AyuTaskView key={step.turnId} task={step.task} onDone={() => setStep({ kind: "ready" })} />');
  });

  it("wires AyuTaskView and the five stub components with their catalog keys", () => {
    const viewSrc = read("components/ayu/tasks/AyuTaskView.tsx");
    for (const [kind, comp, file, key] of [
      ["plan", "PlanTask", "components/ayu/tasks/PlanTask.tsx", "ayuPlan.title"],
      ["visitPrep", "VisitPrepTask", "components/ayu/tasks/VisitPrepTask.tsx", "ayuVisitPrep.title"],
      ["snooze", "SnoozeTask", "components/ayu/tasks/SnoozeTask.tsx", "ayuSnooze.title"],
      ["selfReport", "SelfReportTask", "components/ayu/tasks/SelfReportTask.tsx", "ayuSelfReport.title"],
      ["circleStatus", "CircleTask", "components/ayu/tasks/CircleTask.tsx", "ayuCircle.title"],
    ] as const) {
      expect(viewSrc).toContain(`case "${kind}":`);
      expect(viewSrc).toContain(`<${comp}`);
      const stubSrc = read(file);
      expect(stubSrc).toContain(`export function ${comp}(`);
      expect(stubSrc).toContain(`t("${key}")`);
      expect(stubSrc).toContain("onDone");
      expect(MESSAGES.en).toHaveProperty(key);
    }
  });
});
