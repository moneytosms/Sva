"use client";

import { useEffect } from "react";
import { openDb } from "@/lib/db/idb";
import { ProfileRepository } from "@/lib/db/profiles";
import { settleProcessingMode } from "@/lib/processing/mode";
import { processingModeLoaded } from "@/lib/status/useCapability";

// Settles the device-wide processing mode once per page load. Renders nothing.
// The mode is device-wide, so no profile session guards it. If storage cannot be read the in-memory mirror stays.
export function ProcessingModeLoader() {
  useEffect(() => {
    void openDb()
      .then((db) =>
        settleProcessingMode(db, async () => (await new ProfileRepository(db).list()).length).finally(() => db.close()),
      )
      .catch(() => undefined)
      .finally(processingModeLoaded);
  }, []);
  return null;
}
