// Bot-local, numeric IDs only. Retries update recency but not the original expiry.
export function createUpdateDedupe({ max, ttlMs, now = Date.now }: {
  max: number;
  ttlMs: number;
  now?: () => number;
}): { seen(updateId: number): boolean } {
  if (!Number.isSafeInteger(max) || max < 1 || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError("Invalid update cache bounds");
  }
  const expires = new Map<number, number>();
  return {
    seen(updateId) {
      const time = now();
      const until = expires.get(updateId);
      expires.delete(updateId);
      if (until !== undefined && until > time) {
        expires.set(updateId, until);
        return true;
      }
      if (expires.size >= max) {
        const oldest = expires.keys().next();
        if (!oldest.done) expires.delete(oldest.value);
      }
      expires.set(updateId, time + ttlMs);
      return false;
    },
  };
}
