import { describe, expect, it, vi } from "vitest";
import { logSymptom } from "./notes";

function context(yes: boolean) {
  const record = vi.fn(async () => ({}));
  const confirm = vi.fn(async () => yes);
  const committed = vi.fn();
  const commit = async <T>(write: (profileId: string) => Promise<T>): Promise<T> => { committed(); return write("profile"); };
  return { locale: "en" as const, originalUtterance: "headache and chest pain", timeZone: "Asia/Kolkata", repos: { symptoms: { record } }, guard: async <T>(p: Promise<T>) => p, confirm, commit, record, committed };
}

describe("logSymptom", () => {
  it("confirms the words and unspecified onset before saving", async () => {
    const ctx = context(true);
    expect((await logSymptom({ text: "headache" }, ctx)).forModel.status).toBe("saved");
    expect(JSON.stringify(ctx.confirm.mock.calls[0])).toContain("Not sure");
    expect(ctx.committed).toHaveBeenCalledOnce();
    expect(ctx.record).toHaveBeenCalledOnce();
  });
  it("does not save when declined", async () => {
    const ctx = context(false);
    await logSymptom({ text: "headache" }, ctx);
    expect(ctx.committed).not.toHaveBeenCalled();
  });
  it("rejects words not in the utterance", async () => {
    const ctx = context(true);
    expect((await logSymptom({ text: "fever" }, ctx)).forModel.status).toBe("invalid");
    expect(ctx.confirm).not.toHaveBeenCalled();
  });
  it("returns urgent before confirmation or writing", async () => {
    const ctx = context(true);
    expect((await logSymptom({ text: "chest pain" }, ctx)).urgent).toBe(true);
    expect(ctx.confirm).not.toHaveBeenCalled();
    expect(ctx.committed).not.toHaveBeenCalled();
  });
});

it("does not write when asked to add a separate note", async () => {
  const ctx = context(true);
  const { addNote } = await import("./notes");
  const result = await addNote({ text: "A note" }, ctx);
  expect(result.forModel.status).toBe("unavailable");
  expect(ctx.committed).not.toHaveBeenCalled();
  expect(ctx.record).not.toHaveBeenCalled();
});
