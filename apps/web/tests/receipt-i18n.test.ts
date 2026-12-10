import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/lib/i18n/messages";
import { createT } from "@/lib/i18n/t";
import { explain } from "@/lib/plan/medication";

const LOCALES = ["en-IN", "ml-IN", "hi-IN"] as const;

describe("receipt catalog", () => {
  it("every receipt.fields key resolves in every locale", () => {
    const keys = Object.keys(MESSAGES.en).filter((k) => k.startsWith("receipt.fields."));
    expect(keys.length).toBe(8);
    for (const l of LOCALES) {
      const t = createT(l);
      for (const k of keys) expect(t(k as never).length).toBeGreaterThan(0);
    }
  });

  it("keeps 'needs verification' distinct from 'verified' in every language", () => {
    for (const l of LOCALES) {
      const t = createT(l);
      expect(t("receipt.status.needsVerification")).not.toBe(t("receipt.status.verifiedReady"));
    }
  });

  it("keeps the quote slot for the Fill helper in every locale", () => {
    for (const l of LOCALES) {
      const t = createT(l);
      expect(t("receipt.medication.ambiguous", { field: "X" })).toContain("{quote}");
      expect(t("receipt.followUp.ambiguous", { field: "X" })).toContain("{quote}");
      expect(t("receipt.followUp.relativeResult", { amount: 2, unit: "w", from: "a" })).toContain("{to}");
    }
  });

  it("keeps the English receipt wording unchanged", () => {
    const en = createT("en-IN");
    expect(en("receipt.blockers.selectWords", { field: "Dose" })).toBe("Dose: select the words in the transcript that say this.");
    expect(en("receipt.common.droppedSuggestions", { count: 1 })).toBe("1 suggestion was left out because the quoted words do not match this revision of the transcript.");
    expect(en("receipt.common.droppedSuggestions", { count: 2 })).toBe("2 suggestions were left out because the quoted words do not match this revision of the transcript.");
    expect(en("receipt.medication.unitMg")).toBe("mg");
    expect(explain("missing critical field")).toBe("Medicine name, dose and frequency are required. A weekly medicine also needs the day.");
  });

  it("localizes the explain messages for ml and hi", () => {
    const en = explain("missing critical field");
    expect(explain("missing critical field", createT("ml-IN"))).not.toBe(en);
    expect(explain("missing critical field", createT("hi-IN"))).not.toBe(en);
  });
});
