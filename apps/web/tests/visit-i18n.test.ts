import { describe, expect, it } from "vitest";
import { createT } from "@/lib/i18n/t";
import { MESSAGES } from "@/lib/i18n/messages";
import { visit } from "@/lib/i18n/messages/visit";

const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

describe("visit catalog", () => {
  const keys = Object.keys(visit.en).sort();

  it("has identical keys in every locale, all drafts unreviewed, and only visit.* keys", () => {
    expect(Object.keys(visit.ml).sort()).toEqual(keys);
    expect(Object.keys(visit.hi).sort()).toEqual(keys);
    for (const v of [...Object.values(visit.ml), ...Object.values(visit.hi)]) expect(v.reviewed).toBe(false);
    for (const k of keys) expect(k.startsWith("visit.")).toBe(true);
    expect(Object.keys(MESSAGES.en)).toEqual(expect.arrayContaining(keys));
  });

  it("keeps placeholders identical across locales", () => {
    for (const k of keys) {
      const en = visit.en[k as keyof typeof visit.en] as string;
      expect(ph((visit.ml[k as keyof typeof visit.ml] as { text: string }).text)).toBe(ph(en));
      expect(ph((visit.hi[k as keyof typeof visit.hi] as { text: string }).text)).toBe(ph(en));
    }
  });

  it("resolves visit strings per locale and keeps the stored value verbatim", () => {
    expect(createT("en-IN")("visit.emergency.shortcut")).toBe("Open emergency card");
    expect(createT("ml-IN")("visit.emergency.shortcut")).not.toBe("visit.emergency.shortcut");
    expect(createT("hi-IN")("visit.emergency.spoken", { label: "Allergies", value: "penicillin" })).toBe("Allergies. penicillin");
    expect(createT("en-IN")("visit.prep.completed", { due: "No due date set" })).toBe("Completed · No due date set");
  });
});
