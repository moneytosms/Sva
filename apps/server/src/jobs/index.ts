import type { Db } from "@sva/db";
import { expireInboxRelay } from "../routes/inbox-relay";
import { scheduleEvery } from "../notify/scheduler";
import { runBloodMatchTick } from "./bloodMatch";
import { runDigest } from "./digest";
import { registerMissedDoseVars, runMissedDoseScan } from "./missedDose";

// Background jobs share the notify worker's off-switch: the caller decides whether to start them.
export function startJobs(db: Db): void {
  registerMissedDoseVars();
  scheduleEvery("missed_dose", 60_000, async (now) => {
    await runMissedDoseScan(db, now);
  });
  scheduleEvery("blood_match", 60_000, async (now) => {
    await runBloodMatchTick(db, now);
  });
  scheduleEvery("inbox_relay_expiry", 60_000, (now) => expireInboxRelay(db, now));
  scheduleEvery("digest", 60_000, async (now) => {
    await runDigest(db, now);
  });
}
