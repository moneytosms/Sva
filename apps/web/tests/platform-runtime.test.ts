import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cap = vi.hoisted(() => ({ native: false, platform: "web" }));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => cap.native, getPlatform: () => cap.platform },
}));
const impact = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@capacitor/haptics", () => ({ Haptics: { impact }, ImpactStyle: { Light: "LIGHT" } }));
const remove = vi.hoisted(() => vi.fn(async () => undefined));
const addListener = vi.hoisted(() => vi.fn(async (...args: [string, (s: { isActive: boolean }) => void]) => ({ remove, args })));
vi.mock("@capacitor/app", () => ({ App: { addListener } }));

import { isNative, platformName } from "@/lib/platform/runtime";
import { onAppResume } from "@/lib/platform/lifecycle";
import { tap } from "@/lib/platform/haptics";

function fakeDocument() {
  const listeners = new Set<() => void>();
  const doc = {
    visibilityState: "hidden",
    addEventListener: (_t: string, l: () => void) => listeners.add(l),
    removeEventListener: (_t: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal("document", doc);
  return { doc, fire: () => listeners.forEach((l) => l()), size: () => listeners.size };
}

beforeEach(() => {
  cap.native = false;
  cap.platform = "web";
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllGlobals());

describe("runtime", () => {
  it("is web by default and native when Capacitor says so", () => {
    expect(isNative()).toBe(false);
    expect(platformName()).toBe("web");
    cap.native = true;
    cap.platform = "android";
    expect(isNative()).toBe(true);
    expect(platformName()).toBe("android");
  });
});

describe("onAppResume", () => {
  it("fires on visible, not hidden, and unsubscribes (web)", () => {
    const d = fakeDocument();
    const cb = vi.fn();
    const off = onAppResume(cb);
    d.fire();
    expect(cb).not.toHaveBeenCalled();
    d.doc.visibilityState = "visible";
    d.fire();
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    expect(d.size()).toBe(0);
  });

  it("uses appStateChange isActive on native and removes the listener", async () => {
    cap.native = true;
    const cb = vi.fn();
    const off = onAppResume(cb);
    await vi.waitFor(() => expect(addListener).toHaveBeenCalled());
    const handler = addListener.mock.calls[0]![1];
    handler({ isActive: false });
    expect(cb).not.toHaveBeenCalled();
    handler({ isActive: true });
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    expect(remove).toHaveBeenCalled();
  });
});

describe("tap", () => {
  it("is a no-op on web and impacts on native", async () => {
    await tap();
    expect(impact).not.toHaveBeenCalled();
    cap.native = true;
    await tap();
    expect(impact).toHaveBeenCalledWith({ style: "LIGHT" });
  });
});
