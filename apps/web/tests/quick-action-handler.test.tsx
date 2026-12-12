import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  active: { id: "profile-1" } as { id: string } | null,
  push: vi.fn(),
  quickAction: undefined as ((action: "talk" | "record" | "sos") => void) | undefined,
  effects: [] as Array<() => void | (() => void)>,
}));

vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void)) => {
      mocks.effects.push(effect);
      effect();
    },
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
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
  const replaceState = vi.fn();
  const handlers = new Map<string, () => void>();
  vi.stubGlobal("window", {
    location: { hash, pathname: "/", search: "" },
    history: { replaceState },
    addEventListener: vi.fn((name: string, cb: () => void) => handlers.set(name, cb)),
    removeEventListener: vi.fn(),
  });
  return { replaceState, handlers };
}

beforeEach(() => {
  mocks.active = { id: "profile-1" };
  mocks.push.mockClear();
  mocks.quickAction = undefined;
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
    handlers.get("hashchange")?.();
    expect(onTalk).toHaveBeenCalledOnce();
    mocks.quickAction?.("record");
    expect(mocks.push).toHaveBeenCalledWith("/consultation/");
    window.location.hash = "#sos";
    handlers.get("hashchange")?.();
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
});
