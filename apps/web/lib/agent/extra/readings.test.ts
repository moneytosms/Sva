import { describe, expect, it, vi } from "vitest";
import { recordReading } from "./readings";
import type { RecordInput } from "@/lib/db/observations";

function context(yes: boolean) {
  const record = vi.fn(async (input: RecordInput) => ({ profileId: input.activeProfileId }));
  const confirm = vi.fn(async () => yes);
  const committed = vi.fn();
  const commit = async <T>(write: (profileId: string) => Promise<T>): Promise<T> => { committed(); return write("profile"); };
  return { locale: "en" as const, originalUtterance: "record my BP 130 over 85 or sugar 110", timeZone: "Asia/Kolkata", repos: { observations: { record } }, guard: async <T>(p: Promise<T>) => p, confirm, commit, record, committed };
}

describe("recordReading", () => {
  it("shows the value and unit before committing", async () => {
    const ctx = context(true);
    expect((await recordReading({ kind: "bp", value: "130/85" }, ctx)).forModel.status).toBe("saved");
    const card = ctx.confirm.mock.calls[0];
    expect(JSON.stringify(card)).toContain("mmHg");
    expect(ctx.record).toHaveBeenCalledOnce();
    expect(ctx.record.mock.calls[0][0]).toMatchObject({ activeProfileId: "profile", draft: { valueRaw: "130/85", values: [130, 85], unit: "mmHg" } });
    expect(ctx.committed).toHaveBeenCalledOnce();
  });
  it("does not write when confirmation is declined", async () => {
    const ctx = context(false);
    expect(await recordReading({ kind: "bp", value: "130/85" }, ctx)).toEqual({ forModel: { status: "cancelled" } });
    expect(ctx.committed).not.toHaveBeenCalled();
    expect(ctx.record).not.toHaveBeenCalled();
  });
  it("drops the confirmation when the profile changes", async () => {
    const ctx = context(true);
    ctx.guard = async () => { throw new Error("stale session"); };
    await expect(recordReading({ kind: "bp", value: "130/85" }, ctx)).rejects.toThrow("stale session");
    expect(ctx.committed).not.toHaveBeenCalled();
    expect(ctx.record).not.toHaveBeenCalled();
  });
  it("rejects values absent from the utterance", async () => {
    const ctx = context(true);
    expect((await recordReading({ kind: "bp", value: "131/85" }, ctx)).forModel.status).toBe("invalid");
    expect(ctx.confirm).not.toHaveBeenCalled();
  });
  it("asks for a unit when there is more than one", async () => {
    const ctx = context(true);
    expect((await recordReading({ kind: "sugar", value: "110" }, ctx)).forModel.status).toBe("unit_required");
    expect(ctx.confirm).not.toHaveBeenCalled();
  });
});
