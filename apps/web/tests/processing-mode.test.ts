import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
  it("starts a new install with nothing stored connected", () => {
    expect(initialMode(null)).toBe("connected");
  });

  it("a stored connected value is kept", () => {
    expect(initialMode("connected")).toBe("connected");
  });

  it("a stored device_only value is kept", () => {
    expect(initialMode("device_only")).toBe("device_only");
  });

  it("readStoredProcessingMode is null when nothing is stored or the value is invalid", async () => {
    expect(await readStoredProcessingMode(db)).toBeNull();
    await putRaw("cloud");
    expect(await readStoredProcessingMode(db)).toBeNull();
  });

  it("settle on a fresh install stores connected once", async () => {
    expect(await settleProcessingMode(db)).toBe("connected");
    expect(await readStoredProcessingMode(db)).toBe("connected");
    expect(currentMode()).toBe("connected");
  });

  it("settle keeps a stored device_only choice", async () => {
    await writeProcessingMode(db, "device_only");
    expect(await settleProcessingMode(db)).toBe("device_only");
    expect(await readStoredProcessingMode(db)).toBe("device_only");
  });

  it("a stored device_only value replaces the in-memory mode", async () => {
    await writeProcessingMode(db, "device_only");
    setCurrentMode("connected");
    expect(await settleProcessingMode(db)).toBe("device_only");
    expect(currentMode()).toBe("device_only");
  });
});
