import { describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({ checkPermission: vi.fn(), requestPermission: vi.fn(), send: vi.fn(), compose: vi.fn() }));
const env = vi.hoisted(() => ({ name: "web" }));
vi.mock("@capacitor/core", () => ({ registerPlugin: () => plugin }));
vi.mock("@/lib/platform/runtime", () => ({ platformName: () => env.name, isNative: () => env.name !== "web" }));

import { composeSms, requestSmsPermission, sendSms, smsBridgeAvailable, smsPermissionGranted } from "@/lib/platform/sms";

describe("sms bridge", () => {
  it("is a no-op off Android", async () => {
    env.name = "ios";
    expect(smsBridgeAvailable()).toBe(false);
    expect(await smsPermissionGranted()).toBe(false);
    expect(await requestSmsPermission()).toBe(false);
    expect(await sendSms(["1"], "x")).toBe(false);
    expect(await composeSms("1", "x")).toBe(false);
    expect(plugin.send).not.toHaveBeenCalled();
    expect(plugin.compose).not.toHaveBeenCalled();
  });
  it("calls the plugin on Android and treats errors as false", async () => {
    env.name = "android";
    plugin.checkPermission.mockResolvedValue({ granted: true });
    plugin.send.mockResolvedValueOnce({ sent: 2 }).mockRejectedValueOnce(new Error("x"));
    expect(await smsPermissionGranted()).toBe(true);
    expect(await sendSms(["1", "2"], "x")).toBe(true);
    expect(await sendSms(["1"], "x")).toBe(false);
    plugin.compose.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
    expect(await composeSms("1", "x")).toBe(true);
    expect(await composeSms("1", "x")).toBe(false);
  });
});
