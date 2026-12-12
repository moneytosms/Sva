import { describe, expect, it } from "vitest";
import { addDays, CONTEXT_TTL_MS, dayFollowUp, liveContext, remember, startContext } from "@/lib/ayu/context";

const sessionId = "00000010-0000-4000-8000-000000000010";
const profileId = "00000011-0000-4000-8000-000000000011";
const t0 = 1_800_000_000_000;

describe("Ayu conversation context", () => {
  it("is live for its own session and profile until the TTL", () => {
    const ctx = startContext(sessionId, profileId, t0);
    expect(liveContext(ctx, { sessionId, profileId }, t0 + CONTEXT_TTL_MS - 1)).toBe(ctx);
  });

  it("is dropped at exactly the TTL", () => {
    const ctx = startContext(sessionId, profileId, t0);
    expect(liveContext(ctx, { sessionId, profileId }, t0 + CONTEXT_TTL_MS)).toBeNull();
  });

  it("is dropped for another session, another profile, or no profile", () => {
    const ctx = startContext(sessionId, profileId, t0);
    expect(liveContext(ctx, { sessionId: "other", profileId }, t0)).toBeNull();
    expect(liveContext(ctx, { sessionId, profileId: "other" }, t0)).toBeNull();
    expect(liveContext(ctx, { sessionId, profileId: null }, t0)).toBeNull();
  });

  it("is null when nothing was remembered", () => {
    expect(liveContext(null, { sessionId, profileId }, t0)).toBeNull();
  });

  it("remember updates the topic, date and item and refreshes the clock", () => {
    const ctx = startContext(sessionId, profileId, t0);
    const next = remember(ctx, { topic: "followup", date: "2026-12-20", itemId: "f1" }, t0 + 1000);
    expect(next).toEqual({ sessionId, profileId, topic: "followup", date: "2026-12-20", itemId: "f1", at: t0 + 1000 });
    expect(liveContext(next, { sessionId, profileId }, t0 + CONTEXT_TTL_MS + 500)).toBe(next);
  });
});

describe("dayFollowUp", () => {
  it.each([
    ["What about tomorrow?", 1],
    ["and tomorrow", 1],
    ["tomorrow", 1],
    ["tomorrow?", 1],
    ["naale", 1],
    ["നാളെ", 1],
    ["നാളെയോ", 1],
    ["What about yesterday", -1],
    ["and yesterday", -1],
    ["yesterday", -1],
    ["innale", -1],
    ["ഇന്നലെ", -1],
  ])("%s -> %s", (text, offsetDays) => {
    expect(dayFollowUp(text)).toEqual({ offsetDays });
  });

  it.each(["kal", "कल", "what about tomorrow morning at nine please", "tomorrow I have a fever", "what is due today?"])("%s is not a day follow-up", (text) => {
    expect(dayFollowUp(text)).toBeNull();
  });
});

describe("addDays", () => {
  it("moves across month and year boundaries and leap-year February", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});
