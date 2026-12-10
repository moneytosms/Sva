import { describe, expect, it } from "vitest";
import type { CardRow } from "@/lib/emergency/card";
import { MESSAGES } from "@/lib/i18n/all";
import { createT } from "@/lib/i18n/t";
import { EXTRA_MAX, buildScript } from "@/lib/sos/script";

// Synthetic card rows (labels are not used by the script, values are).
const row = (field: CardRow["field"], value: string): CardRow => ({ field, label: field, value });
const ROWS: CardRow[] = [
  row("name", "Meera"),
  row("age", "about 64 years"),
  row("bloodGroup", "O+"),
  row("allergies", "Penicillin"),
  row("conditions", "Diabetes"),
  row("contacts", "Arjun, Son, 9000000001"),
  row("contacts", "Dr Rao, Doctor, 9000000002"),
  row("preferredHospital", "City Hospital"),
  row("notes", "Uses a walker"),
  row("medicines", "Metformin 500 mg"),
  row("medicines", "Amlodipine 5 mg"),
];
const extra = { place: "Gate 4, Lake Road", happened: "She fell and cannot stand" };

describe("buildScript", () => {
  for (const [short, locale] of [["en", "en-IN"], ["ml", "ml-IN"], ["hi", "hi-IN"]] as const) {
    it(`full script in ${short}`, () => {
      const s = buildScript(ROWS, locale, extra, createT(short, MESSAGES));
      expect(s.text).toMatchSnapshot();
      expect(s.lines.map((l) => l.key)).toEqual(["who", "place", "bloodGroup", "conditions", "medicines", "allergies", "contacts", "happened"]);
      expect(s.text).toBe(s.lines.map((l) => l.text).join(" "));
    });
  }

  const t = createT("en", MESSAGES);
  it("skips missing rows without padding", () => {
    const s = buildScript([row("name", "Meera"), row("conditions", "Diabetes")], "en-IN", {}, t);
    expect(s.text).toBe("This is Meera. Conditions: Diabetes.");
    expect(s.text).not.toMatch(/not given|unknown|none/i);
  });
  it("uses only visible rows: hospital and notes are not read, hidden rows are absent", () => {
    const s = buildScript(ROWS, "en-IN", extra, t);
    expect(s.text).not.toContain("City Hospital");
    expect(s.text).not.toContain("walker");
    expect(buildScript([row("name", "Meera")], "en-IN", {}, t).text).not.toContain("Penicillin");
  });
  it("keeps medicine names exactly as on the card in every locale", () => {
    for (const short of ["en", "ml", "hi"] as const) {
      expect(buildScript(ROWS, "en-IN", {}, createT(short, MESSAGES)).text).toContain("Metformin 500 mg; Amlodipine 5 mg");
    }
  });
  it("an empty card and no typed lines make an empty script", () => {
    expect(buildScript([], "en-IN", {}, t)).toEqual({ lines: [], text: "" });
  });
  it("typed lines are single line and capped", () => {
    const s = buildScript([], "en-IN", { place: "a\n\nb   c", happened: "x".repeat(500) }, t);
    expect(s.lines[0].text).toBe("Place: a b c.");
    expect(s.lines[1].text).toBe(`What happened: ${"x".repeat(EXTRA_MAX)}.`);
  });
  it("blank typed lines are skipped", () => {
    expect(buildScript([row("name", "Meera")], "en-IN", { place: "  ", happened: "" }, t).lines).toHaveLength(1);
  });
});
