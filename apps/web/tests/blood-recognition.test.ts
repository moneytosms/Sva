import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/lib/i18n/all";
import { badgesFor, certificateModel, certificateSvg, firstNameOf } from "@/lib/blood/recognition";

const ids = (n: number) => badgesFor(n).map((b) => b.id);

describe("badgesFor", () => {
  it.each([
    [0, []],
    [1, ["first"]],
    [2, ["first"]],
    [3, ["first", "three"]],
    [4, ["first", "three"]],
    [5, ["first", "three", "five"]],
    [9, ["first", "three", "five"]],
    [10, ["first", "three", "five", "ten"]],
    [40, ["first", "three", "five", "ten"]],
  ])("count %i", (n, want) => expect(ids(n)).toEqual(want));
});

describe("certificate", () => {
  it("holds only first name, count and latest date", () => {
    const m = certificateModel("Asha", 3, "2026-11-02");
    expect(Object.keys(m).sort()).toEqual(["count", "firstName", "latestDate"]);
  });
  it("first name is the first word only", () => {
    expect(firstNameOf("  Asha Menon ")).toBe("Asha");
    expect(firstNameOf(null)).toBeNull();
    expect(firstNameOf("   ")).toBeNull();
  });
  it("escapes text and has no external reference", () => {
    const svg = certificateSvg({ title: "T", name: "<b>&", body: "B", latest: null, footer: "F" });
    expect(svg).toContain("&#60;b&#62;&#38;");
    expect(svg).not.toContain("<b>");
    expect(svg.replace("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:/);
  });
});

describe("wording", () => {
  const BANNED = /\b(reward|rewards|points|discount|cash|gift|gifts|voucher|prize|coupon|free|earn|win|verified)\b/i;
  const keys = (re: RegExp) => Object.keys(MESSAGES.en).filter((k) => re.test(k));
  const text = (k: string) => JSON.stringify((MESSAGES.en as Record<string, unknown>)[k]);
  it("badge, card and thanks strings never imply a reward (en)", () => {
    const ks = keys(/^donor\.(badge|card|thanks)\./);
    expect(ks.length).toBeGreaterThan(8);
    for (const k of ks) expect(text(k), k).not.toMatch(BANNED);
  });
  it("only the never-pay notice names rewards, and only to deny them (en)", () => {
    expect(keys(/^donor\./).filter((k) => BANNED.test(text(k)))).toEqual(["donor.notice.never"]);
    expect(text("donor.notice.never")).toMatch(/never/);
  });
  it("donations are 'you said', never verified", () => {
    expect(text("donor.log.entry")).toMatch(/You said/);
    for (const k of keys(/^donor\./)) expect(text(k), k).not.toMatch(/verif/i);
  });
});
