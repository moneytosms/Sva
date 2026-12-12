import { describe, expect, it } from "vitest";
import { ayuNavigation, visitReviewCommand } from "@/lib/ayu/navigation";

describe("Ayu English navigation", () => {
  it.each([
    ["Please open medicines.", "/medicines"],
    ["Go to appointments", "/appointments"],
    ["Take me to my readings", "/readings"],
    ["Show me my emergency card", "/emergency"],
    ["Open voice settings please", "/settings/voice"],
    ["Open consultation", "/consultation"],
    ["Go to today", "/"],
  ])("opens a fixed app destination for %s", (phrase, href) => {
    expect(ayuNavigation(phrase)).toEqual({ kind: "page", href });
  });

  it.each(["What should I do before my next visit?", "Open visit tasks", "Review my visit tasks"])(
    "opens the task walkthrough for %s",
    (phrase) => expect(ayuNavigation(phrase)).toEqual({ kind: "visitTasks" }),
  );

  it.each([
    "What medicine do I take today?", "When is my next appointment?", "Open https://example.test/",
    "Open admin", "Don't open medicines", "Open medicines and mark them done", "Delete my records",
    "Start recording", "Send SOS", "Open the settings and the medicines",
  ])("leaves %s outside navigation", (phrase) => expect(ayuNavigation(phrase)).toBeNull());
});

describe("spoken visit review", () => {
  it.each([
    ["Hear the quote.", "quote"], ["Please add this task.", "add"], ["Skip this task.", "skip"],
    ["Repeat.", "repeat"], ["Stop review.", "close"],
  ])("recognizes %s", (phrase, action) => expect(visitReviewCommand(phrase)).toBe(action));

  it.each(["Yes", "Confirm", "Don't add this task", "Add everything", "Change the dose", "Save my medicines"])(
    "refuses implicit or unrelated writes for %s",
    (phrase) => expect(visitReviewCommand(phrase)).toBeNull(),
  );
});
