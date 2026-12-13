import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function coldLoad(stored: "device_only" | "connected" | null) {
  vi.resetModules();
  vi.stubGlobal("window", {});
  vi.stubGlobal("indexedDB", new IDBFactory());
  const idb = await import("../lib/db/idb");
  const mode = await import("../lib/processing/mode");
  const token = await import("../lib/account/token");
  const { loadInitialSession } = await import("../lib/account/useAccount");
  const { probe } = await import("../lib/status/capability");
  const { cloudAvailable } = await import("../lib/voice/cloudSpeech");
  const { fetchOcrStatus } = await import("../lib/ocr/external");
  const { apiUrl } = await import("../lib/platform/api");
  const db = await idb.openDb();
  if (stored) await mode.writeProcessingMode(db, stored);
  await token.setToken("synthetic-token");
  const fetcher = vi.fn<typeof fetch>(async (url) => Response.json(url === "/api/v1/me" ? {
    id: "00000000-0000-4000-8000-000000000001",
    email: "person@example.test", emailVerified: true, name: null, role: "user",
    locale: null, timezone: null, phone: null,
    channels: { telegram: false, push: false }, createdAt: "2026-12-01T00:00:00.000Z",
  } : {}));
  vi.stubGlobal("fetch", fetcher);

  // The auth database can be ready while the separate health database is still opening.
  let release!: (value: IDBDatabase) => void;
  let fail!: (reason: Error) => void;
  const pending = new Promise<IDBDatabase>((resolve, reject) => { release = resolve; fail = reject; });
  const open = vi.spyOn(idb, "openDb").mockReturnValue(pending);
  const ctl = new AbortController();
  const session = loadInitialSession();
  const cloud = cloudAvailable(fetcher, ctl.signal);
  const health = probe(fetcher, ctl.signal);
  const ocr = fetchOcrStatus(ctl.signal);
  // Flush auth reads without releasing the delayed mode lookup.
  await token.getToken();
  await token.getToken();
  expect(fetcher).not.toHaveBeenCalled();
  expect(() => apiUrl("/api/speak")).toThrow(mode.DeviceOnlyError);
  return { session, health, cloud, ocr, ctl, token, fetcher, mode, open, db, release: () => release(db), fail };
}

describe("cold-load privacy (#412)", () => {
  it("blocks all requests with stored mode device_only", async () => {
    const stored = "device_only";
    const c = await coldLoad(stored);
    c.release();
    await Promise.all([c.session, c.cloud, c.ocr]);
    expect(await c.health).toEqual({ kind: "device_only" });
    expect(c.open).toHaveBeenCalledOnce();
    expect(c.fetcher).not.toHaveBeenCalled();
    expect(await c.token.getToken()).toBe("synthetic-token");
    expect(c.mode.currentMode()).toBe("device_only");
  });

  // Nothing stored settles connected (new-install default).
  it.each(["connected", null] as const)("defers rather than losing a connected session or reporting device-only (stored %s)", async (stored) => {
    const c = await coldLoad(stored);
    c.release();
    expect((await c.session).status).toBe("signed_in");
    await Promise.all([c.health, c.cloud, c.ocr]);
    expect(c.open).toHaveBeenCalledOnce();
    expect(c.fetcher.mock.calls.map(([url]) => url).sort()).toEqual([
      "/api/capabilities", "/api/health", "/api/ocr/status", "/api/v1/me",
    ]);
  });

  it("keeps read-aloud capability and playback requests local while storage is pending", async () => {
    const c = await coldLoad("device_only");
    const { ReadAloud } = await import("../lib/voice/readaloud");
    const { buildProposal, EMPTY_FORM } = await import("../lib/plan/medication");
    const { SessionManager } = await import("../lib/session/session");
    const manager = new SessionManager("00000000-0000-4000-8000-000000000001");
    const reader = new ReadAloud({
      fetch: c.fetcher, onView: vi.fn(), createAudio: vi.fn(), createUrl: vi.fn(), revokeUrl: vi.fn(),
    });
    const proposal = buildProposal(crypto.randomUUID(), { ...EMPTY_FORM, name: "Example" }, {});
    if (!proposal.success) throw proposal.error;
    const play = reader.play(proposal.data, "en-IN", 1, manager.current(), (s, task) => manager.guard(s, task));
    await vi.waitFor(() => expect(reader.current().state).toBe("loading"));
    expect(c.fetcher).not.toHaveBeenCalled();
    c.release();
    await Promise.all([play, c.session, c.health, c.cloud, c.ocr]);
    expect(c.fetcher).not.toHaveBeenCalled();
  });

  it("fails closed without erasing the saved mode if storage cannot open", async () => {
    const c = await coldLoad("connected");
    c.fail(new Error("storage unavailable"));
    await Promise.all([c.session, c.health, c.cloud, c.ocr]);
    expect(c.fetcher).not.toHaveBeenCalled();
    expect(c.mode.currentMode()).toBe("device_only");
    expect(await c.mode.readStoredProcessingMode(c.db)).toBe("connected");
    c.db.close();
  });

  it("does not revive cancelled probes when a connected mode finally loads", async () => {
    const c = await coldLoad("connected");
    c.ctl.abort();
    c.release();
    await Promise.all([c.session, c.health, c.cloud, c.ocr]);
    expect(c.fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/me"]);
  });
});

describe("reliable startup (#412)", () => {
  it("does not migrate or overwrite a corrupt mode even if profiles exist", async () => {
    const c = await coldLoad(null);
    const idb = await import("../lib/db/idb");
    const { ProfileRepository } = await import("../lib/db/profiles");
    await new ProfileRepository(c.db).seedDemo();
    const list = vi.spyOn(ProfileRepository.prototype, "list");
    const bad = { key: "processingMode", value: "unknown" };
    await idb.transact(c.db, ["meta"], "readwrite", async (tx) => {
      await idb.request(tx.objectStore("meta").put(bad));
    });
    c.release();
    await Promise.all([c.session, c.cloud, c.health, c.ocr]);
    expect(c.mode.currentMode()).toBe("device_only");
    c.open.mockRestore();
    const reopened = await idb.openDb();
    const raw = await idb.transact(reopened, ["meta"], "readonly", (tx) =>
      idb.request(tx.objectStore("meta").get("processingMode")),
    );
    reopened.close();
    expect(raw).toEqual(bad);
    expect(list).not.toHaveBeenCalled();
    expect(c.fetcher).not.toHaveBeenCalled();
  });

  it.each(["visible", "hidden", "stopped"])("only starts a network timeout after storage settles (%s)", async (state) => {
    const c = await coldLoad("connected");
    const { CapabilityMonitor } = await import("../lib/status/capability");
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const check = vi.fn<typeof fetch>(async () => Response.json({}));
    let visible = true;
    const monitor = new CapabilityMonitor({
      fetch: check, online: () => true, visible: () => visible, now: () => 0,
      on: () => () => {}, setTimer: () => 1, clearTimer: () => {},
    });
    const off = monitor.subscribe(() => {});
    expect(timeout).not.toHaveBeenCalled();
    if (state === "hidden") visible = false;
    if (state === "stopped") off();
    c.release();
    await Promise.all([c.session, c.cloud, c.health, c.ocr]);
    if (state !== "visible") {
      expect(timeout).not.toHaveBeenCalled();
      expect(check).not.toHaveBeenCalled();
      expect(monitor.snapshot().state).toBe("checking");
    }
    if (state === "hidden") {
      visible = true;
      await monitor.recheck();
    }
    if (state !== "stopped") {
      expect(timeout).toHaveBeenCalledWith(10_000);
      expect(check).toHaveBeenCalledOnce();
      off();
    }
  });
});
