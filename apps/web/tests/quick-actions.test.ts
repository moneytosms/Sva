import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const state = vi.hoisted(() => ({
  native: false,
  launchUrl: null as { url: string } | null,
  onOpen: undefined as ((event: { url: string }) => void) | undefined,
  remove: vi.fn(),
}));

vi.mock("@/lib/platform/runtime", () => ({ isNative: () => state.native }));
vi.mock("@capacitor/app", () => ({
  App: {
    getLaunchUrl: vi.fn(async () => state.launchUrl),
    addListener: vi.fn(async (_name: string, cb: (event: { url: string }) => void) => {
      state.onOpen = cb;
      return { remove: state.remove };
    }),
  },
}));

import { App } from "@capacitor/app";
import { onQuickAction, parseQuickActionUrl, quickActionHref } from "@/lib/platform/quickActions";

beforeEach(() => {
  state.native = false;
  state.launchUrl = null;
  state.onOpen = undefined;
  state.remove.mockClear();
  vi.mocked(App.addListener).mockClear();
  vi.mocked(App.getLaunchUrl).mockClear();
});

describe("quick actions", () => {
  it("accepts only the three native action URLs", () => {
    for (const action of ["talk", "record", "sos"] as const) {
      expect(parseQuickActionUrl(`in.sva.app://open/${action}`)).toBe(action);
      expect(parseQuickActionUrl(`in.sva.app://open/${action}/`)).toBe(action);
    }
    for (const url of [
      "in.sva.app://open/share",
      "in.sva.app://open/talk?x=1",
      "https://evil.in/open/talk",
      "in.sva.app://open/",
      "javascript:alert(1)",
      "in.sva.app://OPEN/TALK",
    ]) expect(parseQuickActionUrl(url)).toBeNull();
  });

  it("maps each action to its app route", () => {
    expect(quickActionHref("talk")).toBe("/#talk");
    expect(quickActionHref("record")).toBe("/consultation/");
    expect(quickActionHref("sos")).toBe("/#sos");
  });

  it("does not load the plugin on web", () => {
    const callback = vi.fn();
    const unsubscribe = onQuickAction(callback);
    unsubscribe();
    expect(App.addListener).not.toHaveBeenCalled();
  });

  it("keeps the Capacitor app plugin out of static imports", () => {
    const source = readFileSync(new URL("../lib/platform/quickActions.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^\s*import\s+.*["']@capacitor\/app["']/m);
  });

  it("delivers the cold-start URL and later opens on native", async () => {
    state.native = true;
    state.launchUrl = { url: "in.sva.app://open/talk" };
    const callback = vi.fn();
    const unsubscribe = onQuickAction(callback);
    await vi.waitFor(() => expect(callback).toHaveBeenCalledWith("talk"));
    state.onOpen?.({ url: "in.sva.app://open/sos/" });
    expect(callback).toHaveBeenCalledWith("sos");
    unsubscribe();
    expect(state.remove).toHaveBeenCalledOnce();
  });
});
