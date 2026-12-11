import { describe, expect, it } from "vitest";
import { convertTemp, draftObservation, KIND_UNITS, metricKind } from "../lib/plan/observation";

describe("metric kinds", () => {
  it("maps preset and plan metric names to their units", () => {
    expect(metricKind("Blood pressure")).toBe("bp");
    expect(metricKind("Fasting blood sugar")).toBe("sugar");
    expect(metricKind("Body weight")).toBe("weight");
    expect(metricKind("Temperature")).toBe("temp");
    expect(metricKind("Oxygen saturation")).toBe("oxygen");
    expect(metricKind("Pulse")).toBe("pulse");
    expect(metricKind("Peak flow")).toBeNull();
    expect(KIND_UNITS.temp).toEqual(["°C", "°F"]);
  });

  it("converts an in-progress temperature both ways and leaves non-numbers alone", () => {
    expect(convertTemp("37", "°F")).toBe("98.6");
    expect(convertTemp("98.6", "°C")).toBe("37.0");
    expect(convertTemp("", "°F")).toBe("");
    expect(convertTemp("abc", "°C")).toBe("abc");
  });

  it("accepts °F and lb exactly as entered", () => {
    const base = { taskId: null, unitOther: "", date: "2026-12-10", time: "08:00", context: "", timeZone: "Asia/Kolkata" };
    const now = new Date("2026-12-11T00:00:00Z");
    const f = draftObservation({ ...base, metric: "Temperature", valueRaw: "100.4", unit: "°F" }, now);
    expect(f.ok && f.draft.unit).toBe("°F");
    const lb = draftObservation({ ...base, metric: "Weight", valueRaw: "150", unit: "lb" }, now);
    expect(lb.ok && lb.draft.valueRaw).toBe("150");
  });
});
