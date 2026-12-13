import { readProcessingMode, setCurrentMode, writeProcessingMode, type ProcessingMode } from "@/lib/processing/mode";

// The two places the in-memory mirror is updated: after a read on start and after a saved choice.
export async function loadProcessingMode(db: IDBDatabase): Promise<ProcessingMode> {
  const mode = await readProcessingMode(db);
  setCurrentMode(mode);
  return mode;
}

export async function saveProcessingMode(db: IDBDatabase, mode: ProcessingMode): Promise<void> {
  await writeProcessingMode(db, mode);
  setCurrentMode(mode);
}
