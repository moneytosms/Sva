import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUTS, SCREEN_LAYOUT_KEY, SCREEN_SECTIONS, moveSection, parseScreenLayouts, toggleSection } from "@/lib/layout/screenLayout";
import { MESSAGES_EN } from "@/lib/i18n/messages";

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

describe("parseScreenLayouts", () => {
  it("falls back to defaults for null, corrupt or non-object input", () => {
    for (const raw of [null, "", "{nope", "[]", "5"]) expect(parseScreenLayouts(raw)).toBe(DEFAULT_LAYOUTS);
  });

  it("drops unknown ids, bad fields and duplicates, then appends new sections visible", () => {
    const raw = JSON.stringify({
      medicines: [
        { id: "refills", visible: false },
        { id: "bogus", visible: true },
        { id: "refills", visible: true },
        { id: "doses", visible: "yes" },
      ],
    });
    const out = parseScreenLayouts(raw);
    expect(out.medicines).toEqual([
      { id: "refills", visible: false },
      { id: "doses", visible: true },
      { id: "adherence", visible: true },
    ]);
    expect(out.visits).toBe(DEFAULT_LAYOUTS.visits);
  });

  it("never returns a screen with everything hidden", () => {
    const raw = JSON.stringify({ help: SCREEN_SECTIONS.help.map(({ id }) => ({ id, visible: false })) });
    expect(parseScreenLayouts(raw).help).toBe(DEFAULT_LAYOUTS.help);
  });

  it("uses one meta key", () => {
    expect(SCREEN_LAYOUT_KEY).toBe("screenLayouts");
  });
});

describe("toggleSection and moveSection", () => {
  it("toggles visibility but keeps one section visible", () => {
    let items = toggleSection(DEFAULT_LAYOUTS.medicines, "doses");
    expect(items.find((i) => i.id === "doses")?.visible).toBe(false);
    items = toggleSection(items, "adherence");
    expect(toggleSection(items, "refills")).toBe(items);
    expect(toggleSection(items, "doses").find((i) => i.id === "doses")?.visible).toBe(true);
  });

  it("moves up and down and stops at the ends", () => {
    const d = DEFAULT_LAYOUTS.medicines;
    expect(ids(moveSection(d, "adherence", "up"))).toEqual(["adherence", "doses", "refills"]);
    expect(ids(moveSection(d, "doses", "down"))).toEqual(["adherence", "doses", "refills"]);
    expect(moveSection(d, "doses", "up")).toBe(d);
    expect(moveSection(d, "refills", "down")).toBe(d);
  });
});

describe("section labels", () => {
  it("every section has an English label", () => {
    for (const sections of Object.values(SCREEN_SECTIONS)) for (const s of sections) expect(MESSAGES_EN[s.label]).toBeTruthy();
  });
});
