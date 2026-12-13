import { expect, it } from "vitest";
import { createUpdateDedupe } from "../src/telegram/dedupe";

it("drops retries without extending expiry", () => {
  let now = 0;
  const cache = createUpdateDedupe({ max: 2, ttlMs: 10, now: () => now });
  expect(cache.seen(1)).toBe(false);
  now = 9;
  expect(cache.seen(1)).toBe(true);
  now = 10;
  expect(cache.seen(1)).toBe(false);
});

it("evicts the least recently used id at capacity", () => {
  const cache = createUpdateDedupe({ max: 2, ttlMs: 10, now: () => 0 });
  expect(cache.seen(1)).toBe(false);
  expect(cache.seen(2)).toBe(false);
  expect(cache.seen(1)).toBe(true);
  expect(cache.seen(3)).toBe(false);
  expect(cache.seen(2)).toBe(false);
});
