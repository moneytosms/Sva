import { z } from "zod";
import { request, transact } from "@/lib/db/idb";

// Device-wide processing mode (#274). Stored in the existing "meta" store, never per profile.
// apiUrl() is synchronous, so the stored value is mirrored in memory; callers keep the mirror in sync.
export type ProcessingMode = "device_only" | "connected";

// Flipped for new installs by M6-AYU-03d after M6-AYU-01; keep this the only place the default lives.
export const DEFAULT_PROCESSING_MODE: ProcessingMode = "connected";

export class DeviceOnlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeviceOnlyError";
  }
}

const KEY = "processingMode";

const Row = z.object({ key: z.literal(KEY), value: z.enum(["device_only", "connected"]) });

export function readProcessingMode(db: IDBDatabase): Promise<ProcessingMode> {
  return transact(db, ["meta"], "readonly", async (t) => {
    const raw: unknown = await request(t.objectStore("meta").get(KEY));
    const parsed = Row.safeParse(raw);
    return parsed.success ? parsed.data.value : DEFAULT_PROCESSING_MODE;
  });
}

export function writeProcessingMode(db: IDBDatabase, m: ProcessingMode): Promise<void> {
  return transact(db, ["meta"], "readwrite", async (t) => {
    await request(t.objectStore("meta").put({ key: KEY, value: m }));
  });
}

let mode: ProcessingMode = DEFAULT_PROCESSING_MODE;
let blocked = 0;

export function currentMode(): ProcessingMode {
  return mode;
}

export function setCurrentMode(m: ProcessingMode): void {
  mode = m;
}

export function blockedAttempts(): number {
  return blocked;
}

export function resetBlockedAttempts(): void {
  blocked = 0;
}

// Called by apiUrl() each time it refuses a request in device-only mode.
export function noteBlocked(): void {
  blocked += 1;
}
