export type Estimate = { quota?: number; usage?: number };

// False only when the browser reports a quota and the file would not fit in what is left.
// An unknown quota is treated as room (the save itself still handles QuotaExceededError).
export function hasRoom(est: Estimate | null | undefined, bytes: number): boolean {
  if (!est || typeof est.quota !== "number") return true;
  return est.quota - (est.usage ?? 0) >= bytes;
}

export async function checkRoom(bytes: number): Promise<boolean> {
  try {
    return hasRoom(await navigator.storage?.estimate?.(), bytes);
  } catch {
    return true;
  }
}
