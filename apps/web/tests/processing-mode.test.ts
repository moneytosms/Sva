import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDb, request, transact } from "../lib/db/idb";
import { apiUrl } from "../lib/platform/api";
import {
  DEFAULT_PROCESSING_MODE,
  DeviceOnlyError,
  blockedAttempts,
  currentMode,
  initialMode,
  readProcessingMode,
  readStoredProcessingMode,
  resetBlockedAttempts,
  setCurrentMode,
  settleProcessingMode,
  writeProcessingMode,
} from "../lib/processing/mode";

let db: IDBDatabase;
beforeEach(async () => {
  db = await openDb(new IDBFactory());
});

afterEach(() => {
  setCurrentMode("connected");
  resetBlockedAttempts();
});

// Returns whatever fn throws, so assertions run on the unknown value without a cast.
function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
}

const putRaw =(value: unknown) =>
  transact(db, ["meta"], "readwrite", async (t) => void (await request(t.objectStore("meta").put({ key: "processingMode", value }))));

describe("processing mode storage", () => {
  it("reads the default when nothing is stored", async () => {
    expect(await readProcessingMode(db)).toBe(DEFAULT_PROCESSING_MODE);
  });

  it("write then read returns device_only", async () => {
    await writeProcessingMode(db, "device_only");
    expect(await readProcessingMode(db)).toBe("device_only");
  });

  it("reads an invalid stored value as the default", async () => {
    await putRaw("cloud");
    expect(await readProcessingMode(db)).toBe(DEFAULT_PROCESSING_MODE);
  });
});

describe("processing mode guard in apiUrl", () => {
  it("starts in the default mirror", () => {
    expect(currentMode()).toBe(DEFAULT_PROCESSING_MODE);
  });

  it("refuses and counts every call in device_only mode", () => {
    setCurrentMode("device_only");
    expect(() => apiUrl("/api/health")).toThrow(DeviceOnlyError);
    expect(blockedAttempts()).toBe(1);
    expect(() => apiUrl("/api/health")).toThrow(DeviceOnlyError);
    expect(blockedAttempts()).toBe(2);
  });

  it("names the error and keeps the path in its message", () => {
    setCurrentMode("device_only");
    const err = thrownBy(() => apiUrl("/api/health"));
    expect(err).toBeInstanceOf(DeviceOnlyError);
    expect(err).toMatchObject({ name: "DeviceOnlyError", message: "/api/health" });
  });

  it("resetBlockedAttempts sets the count to 0", () => {
    setCurrentMode("device_only");
    expect(() => apiUrl("/api/health")).toThrow(DeviceOnlyError);
    resetBlockedAttempts();
    expect(blockedAttempts()).toBe(0);
  });

  it("returns the path again once connected", () => {
    setCurrentMode("device_only");
    expect(() => apiUrl("/api/health")).toThrow(DeviceOnlyError);
    setCurrentMode("connected");
    expect(apiUrl("/api/health")).toBe("/api/health");
    expect(blockedAttempts()).toBe(1);
  });
});

describe("initial processing mode (M6-AYU-03d)", () => {
  it("starts a new install with nothing stored and no profiles device-only", () => {
    expect(initialMode(null, 0)).toBe("device_only");
  });

  it("keeps an existing install with profiles and nothing stored connected", () => {
    expect(initialMode(null, 2)).toBe("connected");
  });

  it("a stored connected value wins over an empty install", () => {
    expect(initialMode("connected", 0)).toBe("connected");
  });

  it("a stored device_only value wins over profiles created later", () => {
    expect(initialMode("device_only", 5)).toBe("device_only");
  });

  it("readStoredProcessingMode is null when nothing is stored or the value is invalid", async () => {
    expect(await readStoredProcessingMode(db)).toBeNull();
    await putRaw("cloud");
    expect(await readStoredProcessingMode(db)).toBeNull();
  });

  it("settle on a fresh install stores device_only once", async () => {
    expect(await settleProcessingMode(db, async () => 0)).toBe("device_only");
    expect(await readStoredProcessingMode(db)).toBe("device_only");
    expect(currentMode()).toBe("device_only");
  });

  it("settle on an existing install with profiles stores connected", async () => {
    expect(await settleProcessingMode(db, async () => 2)).toBe("connected");
    expect(await readStoredProcessingMode(db)).toBe("connected");
    expect(currentMode()).toBe("connected");
  });

  it("settle never counts profiles once a mode is stored, so demo profiles cannot flip it", async () => {
    await settleProcessingMode(db, async () => 0);
    const count = vi.fn(async () => 3);
    expect(await settleProcessingMode(db, count)).toBe("device_only");
    expect(count).not.toHaveBeenCalled();
    expect(await readStoredProcessingMode(db)).toBe("device_only");
  });

  it("a stored device_only value is applied before any profile count", async () => {
    await writeProcessingMode(db, "device_only");
    setCurrentMode("connected");
    expect(await settleProcessingMode(db, async () => 4)).toBe("device_only");
    expect(currentMode()).toBe("device_only");
  });
});

describe("processing mode localStorage mirror", () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("writing a mode mirrors it to localStorage", async () => {
    await writeProcessingMode(db, "device_only");
    expect(store.get("sva.processingMode")).toBe("device_only");
  });

  it("a fresh module load starts in the mirrored mode before IndexedDB is read", async () => {
    store.set("sva.processingMode", "device_only");
    vi.resetModules();
    const fresh = await import("../lib/processing/mode");
    expect(fresh.currentMode()).toBe("device_only");
  });

  it("an invalid mirror value falls back to the default", async () => {
    store.set("sva.processingMode", "cloud");
    vi.resetModules();
    const fresh = await import("../lib/processing/mode");
    expect(fresh.currentMode()).toBe(DEFAULT_PROCESSING_MODE);
  });

  it("works without a window and never throws", async () => {
    vi.unstubAllGlobals();
    vi.resetModules();
    const fresh = await import("../lib/processing/mode");
    expect(fresh.currentMode()).toBe(DEFAULT_PROCESSING_MODE);
    await expect(fresh.writeProcessingMode(db, "device_only")).resolves.toBeUndefined();
  });
});
