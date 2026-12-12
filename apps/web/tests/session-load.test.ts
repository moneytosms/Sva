import { describe, expect, it, vi } from "vitest";
import { loadGuarded } from "../lib/session/load";
import { SessionManager, StaleSessionError } from "../lib/session/session";

describe("loadGuarded", () => {
  it("returns the result when the session stays current", async () => {
    const m = new SessionManager("a");
    await expect(loadGuarded(m, () => Promise.resolve(7))).resolves.toBe(7);
  });

  it("reads again after a same-profile cancel and returns the second result", async () => {
    const m = new SessionManager("a");
    let n = 0;
    const work = vi.fn(async () => {
      n++;
      if (n === 1) m.invalidate("cancel");
      return n;
    });
    await expect(loadGuarded(m, work)).resolves.toBe(2);
    expect(work).toHaveBeenCalledTimes(2);
  });

  it("drops the result when the profile switches mid-read", async () => {
    const m = new SessionManager("a");
    const work = vi.fn(async () => {
      m.switchTo("b");
      return 1;
    });
    await expect(loadGuarded(m, work)).rejects.toBeInstanceOf(StaleSessionError);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("drops the result when the profile is cleared mid-read", async () => {
    const m = new SessionManager("a");
    await expect(
      loadGuarded(m, async () => {
        m.switchTo(null);
        return 1;
      }),
    ).rejects.toBeInstanceOf(StaleSessionError);
  });

  it("stops after the retry limit when the session keeps being cancelled", async () => {
    const m = new SessionManager("a");
    const work = vi.fn(async () => {
      m.invalidate("cancel");
      return 1;
    });
    await expect(loadGuarded(m, work, { tries: 3 })).rejects.toBeInstanceOf(StaleSessionError);
    expect(work).toHaveBeenCalledTimes(3);
  });

  it("does not read again once the caller's signal is aborted", async () => {
    const m = new SessionManager("a");
    const ac = new AbortController();
    const work = vi.fn(async () => {
      ac.abort();
      m.invalidate("cancel");
      return 1;
    });
    await expect(loadGuarded(m, work, { signal: ac.signal })).rejects.toBeInstanceOf(StaleSessionError);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("passes other errors through without reading again", async () => {
    const m = new SessionManager("a");
    const work = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(loadGuarded(m, work)).rejects.toThrow("boom");
    expect(work).toHaveBeenCalledTimes(1);
  });
});
