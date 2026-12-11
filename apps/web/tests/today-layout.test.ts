import { describe, expect, it } from "vitest";
import { DEFAULT_TODAY_LAYOUT, LAYOUT_KEY, moveWidget, parseTodayLayout, setWidgetColumn } from "@/lib/today/layout";

describe("parseTodayLayout", () => {
  it("falls back to defaults for null, corrupt, non-array or empty input", () => {
    for (const raw of [null, "", "{nope", '{"a":1}', "[]", '[{"id":"x"}]']) {
      expect(parseTodayLayout(raw)).toBe(DEFAULT_TODAY_LAYOUT);
    }
  });

  it("drops unknown ids, bad fields and duplicates, then appends missing widgets", () => {
    const raw = JSON.stringify([
      { id: "readings", visible: false, column: "left" },
      { id: "bogus", visible: true, column: "left" },
      { id: "readings", visible: true, column: "right" },
      { id: "doses", visible: "yes", column: "left" },
      { id: "notes", visible: true, column: "middle" },
    ]);
    const out = parseTodayLayout(raw);
    expect(out[0]).toEqual({ id: "readings", visible: false, column: "left" });
    expect(out.map((i) => i.id).sort()).toEqual(DEFAULT_TODAY_LAYOUT.map((i) => i.id).sort());
    expect(out.find((i) => i.id === "doses")).toEqual({ id: "doses", visible: true, column: "left" });
  });

  it("stores one device-level key in the meta store", () => {
    expect(LAYOUT_KEY).toBe("todayLayout");
  });

  it("moves within a column and skips widgets in the other column", () => {
    const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);
    // Default left: doses, notes, readings_due, refills; right: quick_actions, readings, upcoming, circle, renewals.
    expect(ids(moveWidget(DEFAULT_TODAY_LAYOUT, "notes", "up"))).toEqual(["notes", "doses", "quick_actions", "readings", "upcoming", "readings_due", "refills", "circle", "renewals"]);
    expect(ids(moveWidget(DEFAULT_TODAY_LAYOUT, "quick_actions", "up"))).toEqual(DEFAULT_TODAY_LAYOUT.map((i) => i.id));
    expect(ids(moveWidget(DEFAULT_TODAY_LAYOUT, "renewals", "down"))).toEqual(DEFAULT_TODAY_LAYOUT.map((i) => i.id));
    expect(ids(moveWidget(DEFAULT_TODAY_LAYOUT, "readings", "down"))).toEqual(["doses", "notes", "quick_actions", "upcoming", "readings", "readings_due", "refills", "circle", "renewals"]);
  });

  it("changes column by appending to the end of the order", () => {
    const out = setWidgetColumn(DEFAULT_TODAY_LAYOUT, "doses", "right");
    expect(out.at(-1)).toEqual({ id: "doses", visible: true, column: "right" });
    expect(setWidgetColumn(DEFAULT_TODAY_LAYOUT, "doses", "left")).toBe(DEFAULT_TODAY_LAYOUT);
  });
});
