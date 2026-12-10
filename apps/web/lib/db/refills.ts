import { z } from "zod";
import { StoredReport } from "./doses";
import { getDeviceId, request, StampFields, stamp, transact } from "./idb";
import { MedicationPlan } from "./plans";
import { isActive } from "./profiles";

// Optional tablets-on-hand count (SPEC F-REF-1). One row per medicine; no row means the quantity is unknown.
export const RefillRecord = z.strictObject({
  ...StampFields,
  id: z.string().min(1),
  profileId: z.uuid(),
  candidateId: z.uuid(),
  count: z.number().min(0).finite(),
  // The plan's own unit, kept as stored (never converted).
  unit: z.string().min(1),
  countedAt: z.iso.datetime(),
});
export type RefillRecord = z.infer<typeof RefillRecord>;

export class RefillRepository {
  constructor(
    private readonly db: IDBDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(profileId: string): Promise<RefillRecord[]> {
    const rows = await transact(this.db, ["refills"], "readonly", (t) =>
      request(t.objectStore("refills").index("profileId").getAll(profileId) as IDBRequest<unknown[]>),
    );
    return rows.flatMap((r) => {
      const p = RefillRecord.safeParse(r);
      return p.success && p.data.profileId === profileId ? [p.data] : [];
    });
  }

  // doses.ts `reports()` drops loggedAt, which the count needs; read the stored rows directly.
  async listStoredTakenReports(profileId: string): Promise<StoredReport[]> {
    const rows = await transact(this.db, ["doseReports"], "readonly", (t) =>
      request(t.objectStore("doseReports").index("profileId").getAll(profileId) as IDBRequest<unknown[]>),
    );
    return rows.flatMap((r) => {
      const p = StoredReport.safeParse(r);
      return p.success && p.data.profileId === profileId && p.data.status === "taken" ? [p.data] : [];
    });
  }

  // Sets the count as of now, so doses reported earlier are not subtracted again.
  async setCount(profileId: string, candidateId: string, count: number): Promise<RefillRecord> {
    return transact(this.db, ["meta", "medicationPlans", "refills"], "readwrite", async (t) => {
      if (!(await isActive(t, profileId))) throw new Error("profile is not the active profile");
      const plans = (await request(t.objectStore("medicationPlans").index("profileId").getAll(profileId) as IDBRequest<unknown[]>)) as unknown[];
      const plan = plans.flatMap((r) => {
        const p = MedicationPlan.safeParse(r);
        return p.success && p.data.status === "active" && p.data.candidateId === candidateId ? [p.data] : [];
      })[0];
      if (!plan) throw new Error("no active plan for this medicine");
      const store = t.objectStore("refills");
      const prev = RefillRecord.safeParse(await request(store.get(candidateId)));
      const now = this.now();
      const row = RefillRecord.parse({
        ...stamp(prev.success && prev.data.profileId === profileId ? prev.data : null, { now, deviceId: await getDeviceId(t) }),
        id: candidateId,
        profileId,
        candidateId,
        count,
        unit: plan.dose.unit,
        countedAt: now.toISOString(),
      });
      await request(store.put(row));
      return row;
    });
  }

  async clearCount(profileId: string, candidateId: string): Promise<void> {
    await transact(this.db, ["meta", "refills"], "readwrite", async (t) => {
      if (!(await isActive(t, profileId))) throw new Error("profile is not the active profile");
      const store = t.objectStore("refills");
      const prev = RefillRecord.safeParse(await request(store.get(candidateId)));
      if (prev.success && prev.data.profileId === profileId) await request(store.delete(candidateId));
    });
  }
}
