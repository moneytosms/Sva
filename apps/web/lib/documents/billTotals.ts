import type { StoredBill } from "@/lib/db/bills";
export type YearlyPayerTotal = { year: string; totals: { self: number; insurance: number; scheme: number }; overall: number; count: number };
export function computeYearlyTotals(bills: StoredBill[]): YearlyPayerTotal[] {
  const years = new Map<string, YearlyPayerTotal>();
  for (const bill of bills) {
    if (!bill.confirmed) continue;
    const year = bill.billDate.slice(0, 4);
    const row = years.get(year) ?? { year, totals: { self: 0, insurance: 0, scheme: 0 }, overall: 0, count: 0 };
    const paise = Math.round(bill.amount * 100);
    row.totals[bill.payer] += paise;
    row.overall += paise;
    row.count++;
    years.set(year, row);
  }
  return [...years.values()].sort((a, b) => b.year.localeCompare(a.year)).map((r) => ({ ...r, totals: { self: r.totals.self / 100, insurance: r.totals.insurance / 100, scheme: r.totals.scheme / 100 }, overall: r.overall / 100 }));
}
