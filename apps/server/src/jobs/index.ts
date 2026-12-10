import type { Db } from "@sva/db";
import { scheduleEvery } from "../notify/scheduler";
import { registerMissedDoseVars, runMissedDoseScan } from "./missedDose";

// Background jobs share the notify worker's off-switch: the caller decides whether to start them.
export function startJobs(db: Db): void {
  registerMissedDoseVars();
  scheduleEvery("missed-dose", 60_000, async (now) => {
    await runMissedDoseScan(db, now);
  });
}
