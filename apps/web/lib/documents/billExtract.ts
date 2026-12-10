import type { OcrLine, StoredDocument } from "@/lib/db/documents";
import { isLocalDate } from "@/lib/plan/dates";

export type BillProposal = { amount: number | null; billDate: string | null; facility: string | null; payer: null };
type BillSource = Pick<StoredDocument, "docDate" | "facility"> & { ocr: { lines: Pick<OcrLine, "text">[] } | null };

export function proposeBillFields(doc: BillSource): BillProposal {
  let facility = doc.facility;
  const amounts = new Set<number>();
  const totals = new Set<number>();
  const dates = new Set<string>();
  const lines = Array.isArray(doc.ocr?.lines) ? doc.ocr.lines : [];
  for (const line of lines) {
    if (!line || typeof line.text !== "string") continue;
    const money = line.text.match(/(?:([-−])\s*)?(?:₹|\b(?:rs\.?|inr))\s*([\d,.]+)(?=$|[\s;)])/i);
    if (money && !money[1] && /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(money[2])) {
      const amount = Number(money[2].replaceAll(",", ""));
      if (amount > 0 && Number.isSafeInteger(Math.round(amount * 100))) {
        const explicitTotal = /^\s*(?:grand\s+total|net\s+total|total|amount\s+due)\s*[:=]?\s*(?:₹|rs\.?|inr)/i.test(line.text);
        (explicitTotal ? totals : amounts).add(amount);
      }
    }
    const date = line.text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
    if (date) {
      const value = `${date[3]}-${date[2]}-${date[1]}`;
      if (isLocalDate(value)) dates.add(value);
    }
    const name = line.text.match(/^\s*(?:facility|hospital|clinic|pharmacy)\s*:\s*(.+?)\s*$/i);
    if (!facility && name) facility = name[1].slice(0, 200);
  }
  const candidates = totals.size ? totals : amounts;
  return {
    amount: candidates.size === 1 ? candidates.values().next().value ?? null : null,
    billDate: doc.docDate ?? (dates.size === 1 ? dates.values().next().value ?? null : null),
    facility,
    payer: null,
  };
}
