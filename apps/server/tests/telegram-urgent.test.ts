import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CHEST_STEMS, isUrgentText, NEAR_WORDS, PAIN_STEMS, URGENT_PHRASES } from "../src/telegram/urgent";

it("keeps the approved list and ordering identical to the backend", () => {
  const source = readFileSync(new URL("../../../backend/app/intent.py", import.meta.url), "utf8");
  const list = /URGENT_PHRASES: list\[str\] = \[([\s\S]*?)\]/u.exec(source)?.[1];
  expect(list).toBeDefined();
  expect(URGENT_PHRASES).toEqual(Array.from(list!.matchAll(/"([^"]+)"/gu), (match) => match[1]));
});

it("keeps the chest and pain stems identical to the backend", () => {
  const source = readFileSync(new URL("../../../backend/app/intent.py", import.meta.url), "utf8");
  const stems = (name: string) => {
    const list = new RegExp(`${name}: list\\[str\\] = \\[([\\s\\S]*?)\\]`, "u").exec(source)?.[1];
    expect(list, name).toBeDefined();
    return Array.from(list!.matchAll(/"([^"]+)"/gu), (match) => match[1]);
  };
  expect(CHEST_STEMS).toEqual(stems("CHEST_STEMS"));
  expect(PAIN_STEMS).toEqual(stems("PAIN_STEMS"));
  expect(source).toContain(`NEAR_WORDS = ${NEAR_WORDS}\n`);
});

it.each(["നെഞ്ചിൽ വല്ലാത്ത വേദന", "seene mein bahut tez dard", "അപ്പൂപ്പൻ ഉണരുന്നില്ല", "ammamma thalakarangi veenu"])(
  "recognizes %s with words in between or bystander wording",
  (text) => {
    expect(isUrgentText(text)).toBe(true);
  },
);

it.each(["knee pain since the chest workout", "നെഞ്ചെരിച്ചിലിന്റെ മരുന്ന്", "അവൻ നേരത്തെ ഉണരും"])("does not match %s", (text) => {
  expect(isUrgentText(text)).toBe(false);
});

it.each(["my sister fainted", "NENJU VEDANA", "ബോധം പോയി", "can’t  breathe", "साँस नहीं", "നെഞ്ചില്‍ വേദന"])("recognizes %s", (text) => {
  expect(isUrgentText(text)).toBe(true);
});

it("does not match routine questions", () => {
  expect(isUrgentText("what time is my dose")).toBe(false);
});
