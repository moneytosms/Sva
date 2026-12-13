import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceOnlyNotice } from "./DeviceOnlyNotice";

vi.mock("@/lib/i18n/context", () => ({ useT: () => (key: string) => key }));

describe("DeviceOnlyNotice", () => {
  it("says why and offers the setting as the primary action", () => {
    const html = renderToStaticMarkup(<DeviceOnlyNotice onSettings={() => {}} />);
    expect(html).toContain("voiceMode.deviceOnly");
    expect(html).toContain('class="button button-primary"');
    expect(html).toContain("voiceMode.useServer");
  });
});
