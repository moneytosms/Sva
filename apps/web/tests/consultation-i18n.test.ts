import { describe, expect, it } from "vitest";
import { retentionLabel, sourceLabel, speakerLabel } from "../components/consultation/labels";
import { createT } from "../lib/i18n/t";
import { MESSAGES } from "../lib/i18n/messages";

describe("consultation catalog", () => {
  it("renders consent and retention wording in ml and hi, distinct from English", () => {
    const en = createT("en-IN");
    for (const locale of ["ml-IN", "hi-IN"] as const) {
      const t = createT(locale);
      const heading = t("consultation.record.consentHeading");
      expect(heading.trim()).not.toBe("");
      expect(heading).not.toBe(en("consultation.record.consentHeading"));
      expect(retentionLabel({ retained: true }, t)).not.toBe(retentionLabel({ retained: true }, en));
      expect(sourceLabel({ source: "cloud" }, t)).not.toBe(sourceLabel({ source: "cloud" }, en));
    }
  });

  it("keeps the not-encrypted wording in every language", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"] as const) {
      expect(retentionLabel({ retained: true }, createT(locale))).toMatch(/encrypt/i);
    }
  });

  it("marks every ml and hi consultation entry as unreviewed", () => {
    for (const locale of ["ml", "hi"] as const) {
      for (const [key, value] of Object.entries(MESSAGES[locale])) {
        if (!key.startsWith("consultation.")) continue;
        expect(value.reviewed, key).toBe(false);
      }
    }
  });

  it("uses the same speaker wording in English as before", () => {
    expect(speakerLabel({ speaker: "doctor", attributionSource: "user_labeled" })).toBe("Doctor (labeled by you)");
    expect(speakerLabel({ speaker: "unknown", attributionSource: "none" })).toBe("Unknown speaker");
  });
});
