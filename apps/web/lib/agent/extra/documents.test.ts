import { describe, expect, it, vi } from "vitest";
import { listDocuments, readDocument } from "./documents";

describe("document tools", () => {
  const doc = { id: "doc", type: "lab_report" as const, docDate: null, facility: "Clinic", notes: "Private note", ocr: null };
  const repos = { documents: { list: vi.fn(async () => [doc]), get: vi.fn(async () => doc) } };
  const ctx = { locale: "en" as const, profileId: "profile", repos, guard: async <T>(p: Promise<T>) => p };
  it("lists only minimal fields for the model", async () => {
    const result = await listDocuments({}, ctx);
    expect(result.forModel).toEqual({ documents: [{ id: "doc", type: "lab_report" }] });
    expect(repos.documents.list).toHaveBeenCalledWith("profile");
  });
  it("keeps verbatim notes in the card, not the model result", async () => {
    const result = await readDocument({ documentId: "doc" }, ctx);
    expect(result.card?.notes).toBe("Private note");
    expect(JSON.stringify(result.forModel)).not.toContain("Private note");
  });
});
