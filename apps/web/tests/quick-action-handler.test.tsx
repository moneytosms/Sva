import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  active: { id: "profile-1" } as { id: string } | null,
  pathname: "/",
  push: vi.fn(),
  quickAction: undefined as ((action: "talk" | "record" | "sos") => void) | undefined,
  refs: [] as Array<{ current: unknown }>,
  refIndex: 0,
  effects: [] as Array<() => void | (() => void)>,
}));

vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return {
    ...actual,
    useRef: (initial: unknown) => {
      const index = mocks.refIndex++;
      return (mocks.refs[index] ??= { current: initial });
    },
    useEffect: (effect: () => void | (() => void)) => {
      mocks.effects.push(effect);
      effect();
    },
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }), usePathname: () => mocks.pathname }));
vi.mock("@/components/ProfileProvider", () => ({ useProfiles: () => ({ active: mocks.active }) }));
vi.mock("@/lib/platform/quickActions", () => ({
  onQuickAction: (cb: (action: "talk" | "record" | "sos") => void) => {
    mocks.quickAction = cb;
    return () => undefined;
  },
  quickActionHref: (action: string) => action === "talk" ? "/#talk" : action === "record" ? "/consultation/" : "/#sos",
}));

import { QuickActionHandler } from "@/components/shell/QuickActionHandler";

function setWindow(hash: string) {
  const handlers = new Map<string, Array<() => void>>();
  const location = {
    pathname: "/",
    search: "",
    currentHash: hash,
    get hash() {
      return this.currentHash;
    },
    set hash(value: string) {
      if (value === this.currentHash) return;
      this.currentHash = value;
      for (const cb of handlers.get("hashchange") ?? []) cb();
    },
  };
  const replaceState = vi.fn((_state: unknown, _title: string, url: string) => {
    const hashIndex = url.indexOf("#");
    location.currentHash = hashIndex < 0 ? "" : url.slice(hashIndex);
  });
  vi.stubGlobal("window", {
    location,
    history: { replaceState },
    addEventListener: vi.fn((name: string, cb: () => void) => handlers.set(name, [...(handlers.get(name) ?? []), cb])),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn((event: Event) => {
      for (const cb of handlers.get(event.type) ?? []) cb();
      return true;
    }),
  });
  return { replaceState, handlers };
}

beforeEach(() => {
  mocks.active = { id: "profile-1" };
  mocks.pathname = "/";
  mocks.push.mockClear();
  mocks.quickAction = undefined;
  mocks.refs = [];
  mocks.refIndex = 0;
  mocks.effects = [];
  vi.unstubAllGlobals();
});

describe("QuickActionHandler", () => {
  it("opens Ayu once for #talk and clears the hash when a profile is active", () => {
    const { replaceState } = setWindow("#talk");
    const onTalk = vi.fn();
    QuickActionHandler({ onTalk });
    expect(onTalk).toHaveBeenCalledOnce();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("leaves onboarding in place when there is no active profile", () => {
    mocks.active = null;
    const { replaceState } = setWindow("#talk");
    const onTalk = vi.fn();
    QuickActionHandler({ onTalk });
    expect(onTalk).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("handles #talk on hashchange and routes native actions without consuming #sos", () => {
    const { handlers } = setWindow("");
    const onTalk = vi.fn();
    QuickActionHandler({ onTalk });
    window.location.hash = "#talk";
    handlers.get("hashchange")?.[0]?.();
    expect(onTalk).toHaveBeenCalledOnce();
    mocks.quickAction?.("record");
    expect(mocks.push).toHaveBeenCalledWith("/consultation/");
    window.location.hash = "#sos";
    handlers.get("hashchange")?.[0]?.();
    expect(onTalk).toHaveBeenCalledOnce();
    expect(window.location.hash).toBe("#sos");
  });

  it("does not start microphone capture for any quick action", () => {
    const getUserMedia = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    setWindow("");
    QuickActionHandler({ onTalk: vi.fn() });
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("only opens screens: no microphone, share or alert for #talk and every native action", () => {
    const getUserMedia = vi.fn();
    const share = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia }, share });
    mocks.pathname = "/settings";
    setWindow("#talk");
    const onTalk = vi.fn();
    QuickActionHandler({ onTalk });
    for (const action of ["talk", "record", "sos"] as const) mocks.quickAction?.(action);
    expect(mocks.push.mock.calls).toEqual([["/#talk"], ["/consultation/"], ["/#sos"]]);
    expect(onTalk).toHaveBeenCalledOnce();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it("handles native Talk on already-mounted home even though pushState has no hashchange", () => {
    const { replaceState } = setWindow("");
    const onTalk = vi.fn();
    QuickActionHandler({ onTalk });
    mocks.quickAction?.("talk");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(onTalk).toHaveBeenCalledOnce();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
  });

  it("delivers native SOS to the existing confirm hash handler on home", () => {
    const { handlers } = setWindow("");
    const onTalk = vi.fn();
    const openConfirm = vi.fn();
    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#sos") openConfirm();
    });
    QuickActionHandler({ onTalk });
    mocks.quickAction?.("sos");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(openConfirm).toHaveBeenCalledOnce();
    expect(onTalk).not.toHaveBeenCalled();
    expect(handlers.get("hashchange")).toHaveLength(2);
  });
});
