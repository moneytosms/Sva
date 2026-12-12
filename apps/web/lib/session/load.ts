import { type SessionManager, StaleSessionError } from "./session";

// A screen's first read is guarded like any other result, but a "cancel" rotation keeps the same
// profile and does not re-run the screen's effect, so a dropped read would leave it loading forever.
// Read again in that case; a profile switch or clear still drops the result.
export async function loadGuarded<T>(
  manager: SessionManager,
  work: () => Promise<T>,
  opts: { signal?: AbortSignal; tries?: number } = {},
): Promise<T> {
  const tries = opts.tries ?? 3;
  for (let i = 1; ; i++) {
    try {
      return await manager.guard(manager.current(), work());
    } catch (e) {
      const again = e instanceof StaleSessionError && e.reason === "cancel" && !opts.signal?.aborted && i < tries;
      if (!again) throw e;
    }
  }
}
