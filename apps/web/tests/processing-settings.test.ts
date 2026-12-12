import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadProcessingMode, saveProcessingMode } from "../components/processing/apply";
import { openDb } from "../lib/db/idb";
import { currentMode, readProcessingMode, setCurrentMode, writeProcessingMode } from "../lib/processing/mode";
import { capability, CapabilityMonitor, probe, summary, type MonitorDeps } from "../lib/status/capability";

let db: IDBDatabase;
beforeEach(async () => {
  db = await openDb(new IDBFactory());
});

afterEach(() => {
  setCurrentMode("connected");
});

const deps = (fetch: typeof globalThis.fetch, ready?: Promise<void>): MonitorDeps => ({
  fetch,
  ready,
  online: () => true,
  visible: () => true,
  on: () => () => {},
  setTimer: () => 1,
  clearTimer: () => {},
  now: () => 0,
});

describe("processing setting (#275)", () => {
  it("loads a stored device_only into the mirror", async () => {
    await writeProcessingMode(db, "device_only");
    expect(await loadProcessingMode(db)).toBe("device_only");
    expect(currentMode()).toBe("device_only");
  });

  it("save writes the store and the mirror", async () => {
    await saveProcessingMode(db, "device_only");
    expect(await readProcessingMode(db)).toBe("device_only");
    expect(currentMode()).toBe("device_only");
  });

  it("probe in device-only reports device_only and never calls fetch", async () => {
    setCurrentMode("device_only");
    const fetch = vi.fn<typeof globalThis.fetch>();
    const c = capability(await probe(fetch), true);
    expect(fetch).toHaveBeenCalledTimes(0);
    expect(c).toMatchObject({ state: "device_only", stt: false, tts: false, extraction: false });
    expect(summary(c)).toContain("On this device only");
    expect(summary(c)).not.toContain("could not be reached");
  });

  it("the monitor waits for the stored mode before its first check", async () => {
    await writeProcessingMode(db, "device_only");
    let loaded = () => {};
    const ready = new Promise<void>((resolve) => (loaded = resolve));
    const fetch = vi.fn<typeof globalThis.fetch>();
    const monitor = new CapabilityMonitor(deps(fetch, ready));
    const off = monitor.subscribe(() => {});
    await loadProcessingMode(db);
    loaded();
    await vi.waitFor(() => expect(monitor.snapshot().state).toBe("device_only"));
    expect(fetch).toHaveBeenCalledTimes(0);
    off();
  });

  it("switching to device-only drops a check still in flight", async () => {
    let signal: AbortSignal | null | undefined;
    const fetch = vi.fn<typeof globalThis.fetch>((_, init) => {
      signal = init?.signal;
      return new Promise<Response>(() => {});
    });
    const monitor = new CapabilityMonitor(deps(fetch));
    const off = monitor.subscribe(() => {});
    await saveProcessingMode(db, "device_only");
    await monitor.restart();
    expect(signal?.aborted).toBe(true);
    expect(monitor.snapshot().state).toBe("device_only");
    expect(fetch).toHaveBeenCalledTimes(1);
    off();
  });
});
