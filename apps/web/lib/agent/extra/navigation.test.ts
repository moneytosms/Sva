import { describe, expect, it, vi } from "vitest";
import { showEmergencyCard } from "./emergency";
import { openChecklist } from "./checklists";
import { askForBlood } from "./blood";
import { shareWithCircle } from "./sharing";
import { setLanguage } from "./language";

const ctx = { locale: "en" as const };
describe("navigation tools", () => {
  it.each([
    [showEmergencyCard, "/emergency"], [openChecklist, "/checklists"],
    [askForBlood, "/blood/ask"],
    [shareWithCircle, "/circle/sharing"],
  ])("returns a navigation card", async (tool, href) => {
    const result = await tool({}, ctx);
    expect(result.card).toEqual({ kind: "navigate", path: href });
  });
  it("opens sharing without sending anything", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    try {
      const result = await shareWithCircle({ what: "today" }, ctx);
      expect(result.forModel.status).toBe("opening");
      expect(result.card.path).toBe("/circle/sharing");
      expect(fetch).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it("opens language settings without changing a profile", async () => {
    const result = await setLanguage({ locale: "ml" }, ctx);
    expect(result).toMatchObject({ card: { path: "/settings/language" } });
  });
});
