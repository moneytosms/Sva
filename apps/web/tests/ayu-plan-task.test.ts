import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SessionManager, StaleSessionError } from "../lib/session/session";
import { en } from "../lib/i18n/messages/en/ayuPlan";
import { ml } from "../lib/i18n/messages/ml/ayuPlan";
import { hi } from "../lib/i18n/messages/hi/ayuPlan";

it("only loads facts under the profile session and reads aloud on request", () => {
  const source = readFileSync("components/ayu/tasks/PlanTask.tsx", "utf8");
  expect(source).toContain("session.guard(s, loadRecords(");
  expect(source).toContain("activePlanFacts(");
  expect(source).toContain("player.speak(");
  expect(source).not.toMatch(/lib\/db\/|\.commit\(|\.save\(|\.put\(/);
  for (const catalog of [ml, hi]) {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(en).sort());
    expect(Object.values(catalog).every((entry) => entry.reviewed === false)).toBe(true);
  }
});

it("discards a read that finishes after switching profile", async () => {
  const session = new SessionManager("one");
  const read = session.guard(session.current(), Promise.resolve(["private"]));
  session.switchTo("two");
  await expect(read).rejects.toThrow(StaleSessionError);
});
