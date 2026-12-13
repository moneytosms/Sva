import { describe, expect, it } from "vitest";
import { createT } from "@/lib/i18n/t";
import { fmtMeal } from "@/lib/plan/format";

// Each relation and meal pair is its own catalog entry, so case endings come out right.
describe("fmtMeal", () => {
  it("keeps English unchanged", () => {
    const t = createT("en-IN");
    expect(fmtMeal({ relation: "after", meal: "dinner" }, t)).toBe("After dinner");
    expect(fmtMeal({ relation: "before", meal: "breakfast" }, t)).toBe("Before breakfast");
    expect(fmtMeal({ relation: "with", meal: "food" }, t)).toBe("With food");
  });

  it("uses the oblique form in Hindi", () => {
    const t = createT("hi-IN");
    expect(fmtMeal({ relation: "after", meal: "dinner" }, t)).toBe("रात के खाने के बाद");
    expect(fmtMeal({ relation: "before", meal: "breakfast" }, t)).toBe("नाश्ते से पहले");
    expect(fmtMeal({ relation: "with", meal: "lunch" }, t)).toBe("दोपहर के खाने के साथ");
  });

  it("uses the dative form in Malayalam", () => {
    const t = createT("ml-IN");
    expect(fmtMeal({ relation: "after", meal: "breakfast" }, t)).toBe("പ്രഭാതഭക്ഷണത്തിന് ശേഷം");
    expect(fmtMeal({ relation: "before", meal: "food" }, t)).toBe("ഭക്ഷണത്തിന് മുമ്പ്");
    expect(fmtMeal({ relation: "with", meal: "dinner" }, t)).toBe("രാത്രിഭക്ഷണത്തോടൊപ്പം");
  });

  it("returns null without a meal timing", () => {
    expect(fmtMeal(null, createT("hi-IN"))).toBeNull();
  });
});
