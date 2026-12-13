import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/messages/en/voiceMode";
import { unavailableNotice } from "./unavailableNotice";

describe("unavailableNotice", () => {
  it("says when credits ran out and what still works", () => {
    expect(unavailableNotice("credits")).toBe("voiceMode.credits");
    expect(en["voiceMode.credits"]).toContain("still work");
    expect(unavailableNotice("timeout")).toBe("voiceMode.unavailable");
  });
});
