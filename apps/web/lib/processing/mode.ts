import { z } from "zod";
import { openDb, request, transact } from "@/lib/db/idb";

// Device-wide processing mode (#274). Stored in the existing "meta" store, never per profile.
// apiUrl() is synchronous, so the stored value is mirrored in memory; callers keep the mirror in sync.
export type ProcessingMode = "device_only" | "connected";

// New installs start connected: speech and Ayu's model run on the Sva server,
// and no on-device voice models ship yet. People can still choose device-only.
export const DEFAULT_PROCESSING_MODE: ProcessingMode = "connected";

export class DeviceOnlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeviceOnlyError";
  }
}

const KEY = "processingMode";

const Row = z.object({ key: z.literal(KEY), value: z.enum(["device_only", "connected"]) });

// Nothing stored: every install starts connected. A stored value always wins.
export function initialMode(stored: ProcessingMode | null): ProcessingMode {
  return stored ?? DEFAULT_PROCESSING_MODE;
}

// Only a missing row belongs to the pre-M6 migration. A damaged choice must
// not be interpreted as permission to connect, or overwritten on startup.
function readModeRow(db: IDBDatabase): Promise<ProcessingMode | "invalid" | null> {
  return transact(db, ["meta"], "readonly", async (t) => {
    const raw: unknown = await request(t.objectStore("meta").get(KEY));
    if (raw === undefined) return null;
    const parsed = Row.safeParse(raw);
    return parsed.success ? parsed.data.value : "invalid";
  });
}

export async function readStoredProcessingMode(db: IDBDatabase): Promise<ProcessingMode | null> {
  const stored = await readModeRow(db);
  return stored === "invalid" ? null : stored;
}

export function readProcessingMode(db: IDBDatabase): Promise<ProcessingMode> {
  return readStoredProcessingMode(db).then((m) => m ?? DEFAULT_PROCESSING_MODE);
}

// Settles the mode once per install: a stored value is kept, otherwise the default is written.
export async function settleProcessingMode(db: IDBDatabase): Promise<ProcessingMode> {
  const stored = await readModeRow(db);
  if (stored !== null) {
    const selected = stored === "invalid" ? "device_only" : stored;
    setCurrentMode(selected);
    return selected;
  }
  const mode = initialMode(null);
  await writeProcessingMode(db, mode);
  setCurrentMode(mode);
  return mode;
}

export function writeProcessingMode(db: IDBDatabase, m: ProcessingMode): Promise<void> {
  return transact(db, ["meta"], "readwrite", async (t) => {
    await request(t.objectStore("meta").put({ key: KEY, value: m }));
  });
}

// In a browser "not read yet" must never permit a request. The static renderer
// has no device storage. The first client effect or caller starts the same read.
let mode: ProcessingMode | null = typeof window === "undefined" ? DEFAULT_PROCESSING_MODE : null;
let startup: Promise<void> | undefined;

async function initialize(): Promise<void> {
  try {
    const db = await openDb();
    try {
      await settleProcessingMode(db);
    } finally {
      db.close();
    }
  } catch {
    // A blocked upgrade, failure to read or failed initial write is not consent.
    // Keep this page offline without overwriting a stored choice.
    setCurrentMode("device_only");
  }
}

// Concurrent callers (including a Strict Mode remount) share one initialization.
// Already settled calls need no async hop; consumers re-check apiUrl at send time.
export function pendingProcessingMode(): Promise<void> | undefined {
  if (mode !== null) return undefined;
  return startup ??= initialize();
}

let blocked = 0;

export function currentMode(): ProcessingMode {
  return mode ?? "device_only";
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
