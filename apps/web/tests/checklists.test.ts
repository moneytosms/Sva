import { describe, expect, it } from "vitest";
import { CHECKLISTS } from "@/lib/checklists/checklists";
import { matchChecklistToWallet } from "@/lib/checklists/match";
import { Checklist } from "@/lib/checklists/schema";
import type { StoredDocument } from "@/lib/db/documents";

describe("paperwork checklists", () => {
  it("validates bundled checklists and unique identifiers", () => {
    expect(CHECKLISTS).toHaveLength(3);
    expect(new Set(CHECKLISTS.map((c) => c.id)).size).toBe(CHECKLISTS.length);
    for (const checklist of CHECKLISTS) expect(Checklist.safeParse(checklist).success).toBe(true);
  });
  it("rejects broken dates, references, claims and unknown fields", () => {
    const c = CHECKLISTS[0];
    expect(Checklist.safeParse({ ...c, lastVerified: "2026-02-31" }).success).toBe(false);
    expect(Checklist.safeParse({ ...c, extra: true }).success).toBe(false);
    expect(Checklist.safeParse({ ...c, items: [{ ...c.items[0], sourceIds: ["missing"] }] }).success).toBe(false);
    expect(Checklist.safeParse({ ...c, items: [{ ...c.items[0], label: "You are eligible" }] }).success).toBe(false);
  });
  it("matches document types and leaves non-wallet items unmatched", () => {
    const c = CHECKLISTS[0];
    const doc = { type: "insurance_card" } as StoredDocument;
    const items = matchChecklistToWallet(c, [doc]);
    expect(items.find((i) => i.walletDocType === "insurance_card")).toMatchObject({ inWalletCount: 1, docs: [doc] });
    expect(matchChecklistToWallet(c, []).find((i) => i.walletDocType === "insurance_card")).toMatchObject({ inWalletCount: 0, docs: [] });
    expect(items.find((i) => i.walletDocType === null)).toMatchObject({ inWalletCount: 0, docs: [] });
  });
});
