import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceOnlyNotice } from "./DeviceOnlyNotice";

vi.mock("@/lib/i18n/context", () => ({ useT: () => (key: string) => key }));

describe("DeviceOnlyNotice", () => {
  it("says why and links to the setting without switching anything", () => {
    const html = renderToStaticMarkup(<DeviceOnlyNotice onSettings={() => {}} />);
    expect(html).toContain("voiceMode.deviceOnly");
    expect(html).toContain('href="/settings/processing/"');
    expect(html).not.toContain("<button");
  });
});
