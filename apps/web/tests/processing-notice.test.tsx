import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceOnlyNotice } from "../components/settings/ProcessingSection";

vi.mock("../lib/i18n/context", async () => {
  const { createT } = await import("../lib/i18n/t");
  return { useT: () => createT("en-IN") };
});

describe("device-only notice in Processing settings", () => {
  it("says on-device voice is not there yet, only when device only is selected", () => {
    const html = renderToStaticMarkup(createElement(DeviceOnlyNotice, { mode: "device_only" }));
    expect(html).toContain("On-device voice is coming soon.");
    expect(html).toContain('role="note"');
    expect(renderToStaticMarkup(createElement(DeviceOnlyNotice, { mode: "connected" }))).toBe("");
  });
});
