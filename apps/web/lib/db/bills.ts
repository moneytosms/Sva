import { z } from "zod";
import { isLocalDate, localDateIn } from "@/lib/plan/dates";
import { StoredDocument, MAX_FACILITY_CHARS } from "./documents";
import { getDeviceId, newId, request, StampFields, stamp, transact } from "./idb";
import { isActive, Profile } from "./profiles";

export const Payer = z.enum(["self", "insurance", "scheme"]);
export type Payer = z.infer<typeof Payer>;
const Amount = z.number().positive().refine((amount) => {
  const paise = Math.round(amount * 100);
  return Number.isSafeInteger(paise) && paise > 0 && paise / 100 === amount;
});

export const StoredBill = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  documentId: z.uuid(),
  amount: Amount,
  currency: z.literal("INR"),
  billDate: z.string().refine(isLocalDate),
  facility: z.string().trim().min(1).max(MAX_FACILITY_CHARS),
  payer: Payer,
  confirmed: z.boolean(),
  confirmedAt: z.iso.datetime().nullable(),
  ocrProposed: z.boolean(),
});
export type StoredBill = z.infer<typeof StoredBill>;
export type ConfirmBillInput = Pick<StoredBill, "documentId" | "amount" | "billDate" | "facility" | "payer" | "ocrProposed">;

export class BillRepository {
  constructor(private readonly db: IDBDatabase, private readonly now: () => Date = () => new Date()) {}

  async list(profileId: string): Promise<StoredBill[]> {
    const rows: unknown[] = await transact(this.db, ["bills"], "readonly", (t) =>
      request(t.objectStore("bills").index("profileId").getAll(profileId)),
    );
    return rows.flatMap((row) => {
      const parsed = StoredBill.safeParse(row);
      return parsed.success && parsed.data.profileId === profileId ? [parsed.data] : [];
    });
  }

  async getByDocument(profileId: string, documentId: string): Promise<StoredBill | null> {
    return (await this.list(profileId)).find((row) => row.documentId === documentId) ?? null;
  }

  async confirm(profileId: string, input: ConfirmBillInput): Promise<StoredBill> {
    return transact(this.db, ["profiles", "meta", "documents", "bills"], "readwrite", async (t) => {
      const profile = Profile.safeParse(await request(t.objectStore("profiles").get(profileId)));
      if (!profile.success || !(await isActive(t, profileId))) throw new Error("Profile is no longer active.");
      const doc = StoredDocument.safeParse(await request(t.objectStore("documents").get(input.documentId)));
      if (!doc.success || doc.data.profileId !== profileId || doc.data.type !== "bill") throw new Error("Bill document not found.");
      const store = t.objectStore("bills");
      const rows: unknown[] = await request(store.index("profileId").getAll(profileId));
      const previous = rows.map((row) => StoredBill.safeParse(row))
        .find((row) => row.success && row.data.profileId === profileId && row.data.documentId === input.documentId);
      const prev = previous?.success ? previous.data : null;
      const now = this.now();
      const row = StoredBill.parse({
        ...input,
        id: prev?.id ?? newId(),
        profileId,
        currency: "INR",
        confirmed: true,
        confirmedAt: now.toISOString(),
        ...stamp(prev, { now, deviceId: await getDeviceId(t) }),
      });
      if (row.billDate > localDateIn(now, profile.data.timezone)) throw new Error("Bill date is in the future.");
      await request(store.put(row));
      return row;
    });
  }

  async removeByDocument(profileId: string, documentId: string): Promise<void> {
    await transact(this.db, ["profiles", "meta", "bills"], "readwrite", async (t) => {
      if (!(await isActive(t, profileId))) throw new Error("Profile is no longer active.");
      const store = t.objectStore("bills");
      const rows: unknown[] = await request(store.index("profileId").getAll(profileId));
      for (const row of rows) {
        const parsed = StoredBill.safeParse(row);
        if (parsed.success && parsed.data.profileId === profileId && parsed.data.documentId === documentId) {
          await request(store.delete(parsed.data.id));
        }
      }
    });
  }
}
