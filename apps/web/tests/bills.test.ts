import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { BillRepository } from "../lib/db/bills";
import { DocumentRepository } from "../lib/db/documents";
import { buildExport } from "../lib/db/export";
import { DeletionRepository } from "../lib/db/deletion";
import { openDb } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { computeYearlyTotals } from "../lib/documents/billTotals";
import { proposeBillFields } from "../lib/documents/billExtract";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

it("confirms only the active profile's bills and totals confirmed paise", async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  const [a, b] = TWO_PROFILES;
  await profiles.setActive(a.id);
  const docs = new DocumentRepository(db, () => new Date("2026-11-30T04:30:00Z"));
  const doc = await docs.add(a.id, { type: "bill", docDate: null, facility: null, notes: null, blob: new Blob(["x"], { type: "application/pdf" }), mime: "application/pdf", width: null, height: null });
  const repo = new BillRepository(db, () => new Date("2026-11-30T04:30:00Z"));
  const input = { documentId: doc.id, amount: 199.99, billDate: "2026-11-20", facility: "Clinic", payer: "self" as const, ocrProposed: false };
  for (const invalid of [{ ...input, amount: 0 }, { ...input, amount: Infinity }, { ...input, amount: 1e-10 }, { ...input, billDate: "2026-02-30" }, { ...input, documentId: crypto.randomUUID() }]) await expect(repo.confirm(a.id, invalid)).rejects.toThrow();
  const row = await repo.confirm(a.id, input);
  expect(row).toMatchObject({ confirmed: true, rev: 1, deviceId: expect.any(String), updatedAt: expect.any(String) });
  expect(computeYearlyTotals([row, { ...row, amount: 100.01 }, { ...row, confirmed: false }])).toEqual([{ year: "2026", totals: { self: 300, insurance: 0, scheme: 0 }, overall: 300, count: 2 }]);
  expect((await buildExport(db, a.id, new Date())).records.bills).toEqual([row]);
  await profiles.setActive(b.id);
  await expect(repo.confirm(a.id, input)).rejects.toThrow();
  await expect(repo.confirm(b.id, input)).rejects.toThrow();
  await profiles.setActive(a.id);
  const deletion = new DeletionRepository(db);
  await deletion.remove(await deletion.preview({ kind: "profile", profileId: a.id }), a.id);
  expect(await repo.list(a.id)).toEqual([]);
});

it("proposes OCR amounts and dates without choosing payer", () => {
  const doc = { ocr: { lines: [{ text: "Total ₹450" }, { text: "21/11/2026" }] }, docDate: null, facility: "Clinic" };
  expect(proposeBillFields(doc)).toEqual({ amount: 450, billDate: "2026-11-21", facility: "Clinic", payer: null });
  expect(proposeBillFields({ ...doc, ocr: null }).amount).toBeNull();
});

it("prefers labeled totals and refuses ambiguous or malformed amounts", () => {
  const proposal = (lines: string[]) => proposeBillFields({ docDate: null, facility: null, ocr: { lines: lines.map((text) => ({ text })) } });
  expect(proposal(["Rs. 1,250.50", "Total INR 800"]).amount).toBe(800);
  expect(proposal(["Rs 100", "Rs 200"]).amount).toBeNull();
  expect(proposal(["Rs 12.345"]).amount).toBeNull();
  expect(proposal(["Total ₹1,25,000.50", "Sub total Rs. 1,00,000"]).amount).toBe(125000.50);
  expect(proposal(["-₹400", "₹123abc"]).amount).toBeNull();
  expect(proposal(["02/01/2025", "04/01/2025"]).billDate).toBeNull();
  expect(proposal(["Clinic: Synthetic Clinic"]).facility).toBe("Synthetic Clinic");
});
