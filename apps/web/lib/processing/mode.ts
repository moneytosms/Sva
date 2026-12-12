import { z } from "zod";
import { request, transact } from "@/lib/db/idb";

// Device-wide processing mode (#274). Stored in the existing "meta" store, never per profile.
// apiUrl() is synchronous, so the stored value is mirrored in memory; callers keep the mirror in sync.
export type ProcessingMode = "device_only" | "connected";

// In-memory start value before the stored mode is known. Installs that predate M6 keep "connected";
// new installs get "device_only" from initialMode().
export const DEFAULT_PROCESSING_MODE: ProcessingMode = "connected";

export class DeviceOnlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeviceOnlyError";
  }
}

const KEY = "processingMode";

const Row = z.object({ key: z.literal(KEY), value: z.enum(["device_only", "connected"]) });

// Nothing stored: an install with no profiles is new (device-only); one with profiles predates M6 (connected).
// A stored value always wins.
export function initialMode(stored: ProcessingMode | null, profileCount: number): ProcessingMode {
  if (stored !== null) return stored;
  return profileCount === 0 ? "device_only" : "connected";
}

export function readStoredProcessingMode(db: IDBDatabase): Promise<ProcessingMode | null> {
  return transact(db, ["meta"], "readonly", async (t) => {
    const raw: unknown = await request(t.objectStore("meta").get(KEY));
    const parsed = Row.safeParse(raw);
    return parsed.success ? parsed.data.value : null;
  });
}

export function readProcessingMode(db: IDBDatabase): Promise<ProcessingMode> {
  return readStoredProcessingMode(db).then((m) => m ?? DEFAULT_PROCESSING_MODE);
}

// Settles the mode once per install: a stored value is kept, otherwise the start mode is computed and written.
// countProfiles runs only when nothing is stored, so later demo or profile changes never flip a stored mode.
export async function settleProcessingMode(db: IDBDatabase, countProfiles: () => Promise<number>): Promise<ProcessingMode> {
  const stored = await readStoredProcessingMode(db);
  if (stored !== null) {
    setCurrentMode(stored);
    return stored;
  }
  const mode = initialMode(null, await countProfiles());
  await writeProcessingMode(db, mode);
  setCurrentMode(mode);
  return mode;
}

// localStorage mirror so the first apiUrl() calls after a reload already see the stored mode.
// IndexedDB stays the source of truth; the mirror is only read at module load.
const MIRROR_KEY = "sva.processingMode";

function mirrorStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readMirror(): ProcessingMode | null {
  try {
    const raw = mirrorStorage()?.getItem(MIRROR_KEY);
    return raw === "device_only" || raw === "connected" ? raw : null;
  } catch {
    return null;
  }
}

function writeMirror(m: ProcessingMode): void {
  try {
    mirrorStorage()?.setItem(MIRROR_KEY, m);
  } catch {
    // Blocked storage: IndexedDB still holds the value; only the synchronous start is lost.
  }
}

export function writeProcessingMode(db: IDBDatabase, m: ProcessingMode): Promise<void> {
  return transact(db, ["meta"], "readwrite", async (t) => {
    await request(t.objectStore("meta").put({ key: KEY, value: m }));
  }).then(() => writeMirror(m));
}

let mode: ProcessingMode = readMirror() ?? DEFAULT_PROCESSING_MODE;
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
