import { expect, it, vi } from "vitest";
import { refillStatus } from "./refill";
import type { MedicationPlan } from "@/lib/db/plans";
import type { RefillRecord } from "@/lib/db/refills";
import type { StoredReport } from "@/lib/db/doses";

it("reads refill data for the active profile", async () => {
  const listActive = vi.fn(async (): Promise<MedicationPlan[]> => []);
  const list = vi.fn(async (): Promise<RefillRecord[]> => []);
  const listStoredTakenReports = vi.fn(async (): Promise<StoredReport[]> => []);
  const ctx = { locale: "en" as const, profileId: "profile", repos: { plans: { listActive }, refills: { list, listStoredTakenReports } }, guard: async <T>(p: Promise<T>) => p };
  expect((await refillStatus({}, ctx)).forModel).toEqual({ count: 0 });
  expect(listActive).toHaveBeenCalledWith("profile");
  expect(list).toHaveBeenCalledWith("profile");
  expect(listStoredTakenReports).toHaveBeenCalledWith("profile");
});
