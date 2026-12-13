"use client";

import { useEffect } from "react";
import { pendingProcessingMode } from "@/lib/processing/mode";

// Begin even on a page with no network callers. Other effects may have started first.
export function ProcessingModeLoader() {
  useEffect(() => {
    void pendingProcessingMode();
  }, []);
  return null;
}
