import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/lib/i18n/all";
import { createT } from "@/lib/i18n/t";
import { buildBystanderScript, type BystanderFacts } from "@/lib/sos/bystanderScript";
import { EXTRA_MAX } from "@/lib/sos/script";

const ALL_CONFIRMED: BystanderFacts = {
  relation: "father",
  age: "65",
  place: "Gate 4, Lake Road",
  happened: "Fell near the stairs",
  confirmed: ["happened", "place", "age", "relation"],
};

describe("buildBystanderScript", () => {
  const t = createT("en", MESSAGES);

  it("includes all four confirmed facts in order relation, age, place, happened", () => {
    const s = buildBystanderScript("en-IN", ALL_CONFIRMED, t);
    expect(s.lines.map((l) => l.key)).toEqual(["relation", "age", "place", "happened"]);
    expect(s.lines.map((l) => l.text)).toEqual([
      "The person is my father.",
      "They are about 65 years old.",
      "Place: Gate 4, Lake Road.",
      "What happened: Fell near the stairs.",
    ]);
    expect(s.text).toBe(s.lines.map((l) => l.text).join(" "));
  });

  it("skips a field when given in facts but omitted from confirmed", () => {
    const s = buildBystanderScript(
      "en-IN",
      {
        relation: "mother",
        age: "70",
        place: "Gate 4, Lake Road",
        happened: "Dizzy after standing",
        confirmed: ["relation", "age", "happened"],
      },
      t,
    );
    expect(s.lines.map((l) => l.key)).toEqual(["relation", "age", "happened"]);
    expect(s.text).not.toContain("Gate 4");
    expect(s.text).not.toContain("Place:");
  });

  it("returns empty lines and text when confirmed is empty", () => {
    const s = buildBystanderScript(
      "en-IN",
      {
        relation: "father",
        age: "65",
        place: "Gate 4, Lake Road",
        happened: "Fell near the stairs",
        confirmed: [],
      },
      t,
    );
    expect(s).toEqual({ lines: [], text: "" });
  });

  it("skips confirmed fields whose value is whitespace-only or undefined", () => {
    const s = buildBystanderScript(
      "en-IN",
      {
        relation: "   \n\t  ",
        age: "",
        place: "Main gate",
        confirmed: ["relation", "age", "place", "happened"],
      },
      t,
    );
    expect(s.lines).toEqual([{ key: "place", text: "Place: Main gate." }]);
    expect(s.text).toBe("Place: Main gate.");
  });

  it("cuts a 300-character happened value to EXTRA_MAX", () => {
    const longHappened = "x".repeat(300);
    const s = buildBystanderScript(
      "en-IN",
      {
        happened: longHappened,
        confirmed: ["happened"],
      },
      t,
    );
    expect(s.lines).toEqual([
      { key: "happened", text: `What happened: ${"x".repeat(EXTRA_MAX)}.` },
    ]);
  });

  it("never emits keys for name, blood group, medicines, allergies, conditions, or contacts", () => {
    const forbiddenKeys = new Set(["who", "name", "bloodGroup", "medicines", "allergies", "conditions", "contacts"]);
    const s = buildBystanderScript("en-IN", ALL_CONFIRMED, t);
    for (const line of s.lines) {
      expect(forbiddenKeys.has(line.key)).toBe(false);
    }
    expect(s.lines.map((l) => l.key)).toEqual(["relation", "age", "place", "happened"]);
  });

  it("translates relation and bystanderAge lines across en, ml, and hi", () => {
    for (const [short, locale] of [["en", "en-IN"], ["ml", "ml-IN"], ["hi", "hi-IN"]] as const) {
      const s = buildBystanderScript(locale, ALL_CONFIRMED, createT(short, MESSAGES));
      expect(s.lines.map((l) => l.key)).toEqual(["relation", "age", "place", "happened"]);
      expect(s.lines[0].text).toContain("father");
      expect(s.lines[1].text).toContain("65");
    }
  });
});
