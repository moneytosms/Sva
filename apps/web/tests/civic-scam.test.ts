import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getGuide } from "../lib/civic/guides";
import { buildScamGuidance, matchScamSituations, SCAM_SITUATION_TAGS } from "../lib/civic/scam";

const examples = [
  ["otp_or_pin", "Asked for UPI PIN", "ഒടിപി ചോദിച്ചു", "ओटीपी माँगा", "otp chodichu"],
  ["scheme_or_refund_fee", "Health scheme refund fee", "റീഫണ്ടിന് ഫീസ്", "योजना के लिए शुल्क", "yojana ke paise"],
  ["blood_payment", "Pay for a blood donor", "രക്തദാതാവിന് പണം", "खून के लिए पैसे", "bloodinu paisa"],
  ["medicine_delivery_payment", "Pay for medicine delivery", "മരുന്ന് ഡെലിവറിക്ക് പണം", "दवा डिलीवरी के लिए पैसे", "dawai delivery paise"],
  ["impersonation_kyc", "KYC update", "കെവൈസി പുതുക്കണം", "केवाईसी अपडेट", "kyc karna hai"],
  ["link_or_app", "Install a screen-sharing app", "ലിങ്ക് തുറക്കൂ", "लिंक खोलो", "link kholo"],
  ["threat_or_urgency", "Digital arrest", "ഡിജിറ്റൽ അറസ്റ്റ്", "डिजिटल गिरफ्तारी", "abhi karo"],
] as const;

describe("cited scam check", () => {
  it.each(examples)("detects %s in English, Malayalam, Hindi and romanized input", (tag, ...texts) => {
    for (const text of texts) expect(matchScamSituations(text)).toContain(tag);
  });

  it("returns multiple relevant signs without retaining the input", () => {
    expect(matchScamSituations("Asked for UPI PIN for scheme refund")).toEqual(["otp_or_pin", "scheme_or_refund_fee"]);
  });

  it("shows general next steps when no signals match", () => {
    expect(matchScamSituations("Your appointment is on Tuesday")).toEqual([]);
    const result = buildScamGuidance([]);
    expect(result.warnings).toEqual([]);
    expect(result.nextSteps).not.toHaveLength(0);
    expect(result.disclaimerMode).toBe("rules_and_cited_guide");
  });

  it("returns only sourced guide blocks and covers all seven tags", () => {
    const guide = getGuide("scam-warning-signs")!;
    const result = buildScamGuidance(SCAM_SITUATION_TAGS);
    expect(result.lastVerified).toBe(guide.lastVerified);
    expect(new Set(result.warnings.flatMap((block) => block.tags))).toEqual(new Set(SCAM_SITUATION_TAGS));
    for (const block of [...result.warnings, ...result.nextSteps]) {
      expect(guide.sections.flatMap((section) => section.blocks)).toContain(block);
      for (const id of block.sourceIds) expect(result.sources.some((source) => source.id === id)).toBe(true);
    }
  });

  it("avoids verdict and confidence copy", () => {
    const english = readFileSync(new URL("../lib/i18n/messages/en/civic.ts", import.meta.url), "utf8");
    expect(english).not.toMatch(/this is a scam|safe to|100%/i);
  });
});
