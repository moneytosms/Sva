"use client";

import { useEffect } from "react";
import { openDb } from "@/lib/db/idb";
import { processingModeLoaded } from "@/lib/status/useCapability";
import { loadProcessingMode } from "./apply";

// Copies the stored processing mode into memory once per page load. Renders nothing.
// The mode is device-wide, so no profile session guards it. If storage cannot be read the default applies.
export function ProcessingModeLoader() {
  useEffect(() => {
    void openDb()
      .then((db) => loadProcessingMode(db).finally(() => db.close()))
      .catch(() => undefined)
      .finally(processingModeLoaded);
  }, []);
  return null;
}
