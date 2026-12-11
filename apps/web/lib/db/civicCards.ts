import { z } from "zod";
import { hasReportDetails, Report1930Input, reportFields } from "@/lib/civic/report1930";
import { getDeviceId, newId, request, stamp, StampFields, transact } from "./idb";
import { isActive, Profile } from "./profiles";

export const StoredCivicCard = z.strictObject({
  ...StampFields,
  ...reportFields,
  id: z.uuid(),
  profileId: z.uuid(),
  kind: z.literal("report_1930"),
}).refine(hasReportDetails);
export type StoredCivicCard = z.infer<typeof StoredCivicCard>;

export class CivicCardRepository {
  constructor(private readonly db: IDBDatabase, private readonly now: () => Date = () => new Date()) {}

  private async withActiveCardStore<T>(
    profileId: string,
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore, txn: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    return transact(this.db, ["profiles", "meta", "civicCards"], mode, async (txn) => {
      const profile: unknown = await request(txn.objectStore("profiles").get(profileId));
      if (!Profile.safeParse(profile).success || !(await isActive(txn, profileId))) {
        throw new Error("profile is not the active profile");
      }
      return run(txn.objectStore("civicCards"), txn);
    });
  }

  async list(profileId: string): Promise<StoredCivicCard[]> {
    return this.withActiveCardStore(profileId, "readonly", async (store) => {
      const rows = await request(store.index("profileId").getAll(profileId) as IDBRequest<unknown[]>);
      return rows.flatMap((row) => {
        const result = StoredCivicCard.safeParse(row);
        return result.success && result.data.profileId === profileId ? [result.data] : [];
      }).sort((a, b) => b.id.localeCompare(a.id));
    });
  }

  async get(profileId: string, id: string): Promise<StoredCivicCard | null> {
    return this.withActiveCardStore(profileId, "readonly", async (store) => {
      const result = StoredCivicCard.safeParse(await request(store.get(id)));
      return result.success && result.data.profileId === profileId ? result.data : null;
    });
  }

  async save(profileId: string, input: Report1930Input, id = newId()): Promise<StoredCivicCard> {
    const draft = Report1930Input.parse(input);
    return this.withActiveCardStore(profileId, "readwrite", async (store, txn) => {
      const previous: unknown = await request(store.get(id));
      if (previous !== undefined) {
        const card = StoredCivicCard.parse(previous);
        if (card.profileId !== profileId) throw new Error("card belongs to another profile");
        return card;
      }
      const row = StoredCivicCard.parse({
        ...draft,
        ...stamp(null, { now: this.now(), deviceId: await getDeviceId(txn) }),
        id,
        profileId,
        kind: "report_1930",
      });
      await request(store.add(row));
      return row;
    });
  }

  async remove(profileId: string, id: string): Promise<void> {
    return this.withActiveCardStore(profileId, "readwrite", async (store) => {
      const row: unknown = await request(store.get(id));
      if (row === undefined) return;
      if (StoredCivicCard.parse(row).profileId !== profileId) throw new Error("card belongs to another profile");
      await request(store.delete(id));
    });
  }
}
