import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { checkInText } from "../components/ayu/tasks/CircleTask";
import { en } from "../lib/i18n/messages/en/ayuCircle";

it("starts a check-in without health details or conclusions", () => {
  expect(checkInText("Demo")).toBe("Hi Demo, checking in. How are you today?");
  expect(Object.values(en).join(" ")).not.toMatch(/missed|high|normal/i);
});

it("guards both reads and rechecks sharing before leaving Sva", () => {
  const source = readFileSync("components/ayu/tasks/CircleTask.tsx", "utf8");
  const first = source.indexOf("fetchCircle(s.signal)");
  const second = source.lastIndexOf("fetchCircle(s.signal)");
  expect(source.indexOf('currentMode() === "device_only"')).toBeGreaterThan(-1);
  expect(source.indexOf('currentMode() === "device_only"')).toBeLessThan(first);
  expect(first).toBeLessThan(second);
  expect(source.indexOf("window.location.assign")).toBeGreaterThan(second);
  expect(source.indexOf("fresh.data.people.find")).toBeGreaterThan(second);
  expect(source).not.toContain("sendSms");
});
