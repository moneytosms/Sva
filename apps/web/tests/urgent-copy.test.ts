import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/lib/i18n/all";
import { createT } from "@/lib/i18n/t";

const REVIEWED_KEYS = [
  "today.urgent.message",
  "today.urgent.call112",
  "today.urgent.disclaimer",
] as const;

describe("fixed 112 urgent message", () => {
  it("shows reviewed 112 urgent copy in every locale", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"] as const) {
      const t = createT(locale);
      expect(t("today.urgent.message")).toContain("112");
      expect(t("today.urgent.call112")).toContain("112");
      expect(t("today.urgent.disclaimer")).toContain("Sva");
    }

    for (const short of ["ml", "hi"] as const) {
      for (const key of REVIEWED_KEYS) {
        const entry = MESSAGES[short][key];
        expect(entry.reviewed).toBe(true);
        expect("text" in entry ? entry.text.trim() : "").not.toBe("");
        expect(createT(short)(key)).not.toBe(createT("en")(key));
      }
    }
  });
});
