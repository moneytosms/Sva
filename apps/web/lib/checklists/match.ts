import type { StoredDocument } from "@/lib/db/documents";
import type { Checklist } from "./schema";

export type ChecklistMatchItem = Checklist["items"][number] & { inWalletCount: number; docs: StoredDocument[] };
export function matchChecklistToWallet(checklist: Checklist, docs: StoredDocument[]): ChecklistMatchItem[] {
  return checklist.items.map((item) => {
    const matches = item.walletDocType === null ? [] : docs.filter((doc) => doc.type === item.walletDocType);
    return { ...item, inWalletCount: matches.length, docs: matches };
  });
}
