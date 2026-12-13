import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { isUrgentText, URGENT_PHRASES } from "../src/telegram/urgent";

it("keeps the approved list and ordering identical to the backend", () => {
  const source = readFileSync(new URL("../../../backend/app/intent.py", import.meta.url), "utf8");
  const list = /URGENT_PHRASES: list\[str\] = \[([\s\S]*?)\]/u.exec(source)?.[1];
  expect(list).toBeDefined();
  expect(URGENT_PHRASES).toEqual(Array.from(list!.matchAll(/"([^"]+)"/gu), (match) => match[1]));
});

it.each(["my sister fainted", "NENJU VEDANA", "ബോധം പോയി", "can’t  breathe", "साँस नहीं", "നെഞ്ചില്‍ വേദന"])("recognizes %s", (text) => {
  expect(isUrgentText(text)).toBe(true);
});

it("does not match routine questions", () => {
  expect(isUrgentText("what time is my dose")).toBe(false);
});
