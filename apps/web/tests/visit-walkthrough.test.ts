import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import {
  confirmableTask, matchVisitTask, openVisitTasks, visitCommand, walkthroughSource,
} from "@/lib/ayu/visitWalkthrough";
import { newSegment } from "@/lib/consultation/segments";
import { ConsultationRepository } from "@/lib/db/consultations";
import { openDb } from "@/lib/db/idb";
import { ProfileRepository } from "@/lib/db/profiles";
import type { VisitTask } from "@/lib/plan/visitPreparation";
import { SessionManager } from "@/lib/session/session";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const blood: VisitTask = { id: ID(1), text: "Get a blood test", completed: false, dueDate: "2026-12-22" };
const scan: VisitTask = { id: ID(2), text: "Arrange an ultrasound", completed: false, dueDate: null };
const done: VisitTask = { id: ID(3), text: "Bring the older report", completed: true, dueDate: null };

describe("visit walkthrough command rules", () => {
  it.each([
    ["Next task.", "next"], ["അടുത്ത കാര്യം", "next"], ["अगला काम।", "next"],
    ["previous", "previous"], ["മുമ്പത്തെ കാര്യം", "previous"], ["पीछे", "previous"],
    ["read again", "repeat"], ["വീണ്ടും വായിക്കുക", "repeat"], ["फिर से पढ़ें", "repeat"],
    ["hear source", "source"], ["ഉറവിടം വായിക്കുക", "source"], ["स्रोत सुनाएँ", "source"],
    ["mark done", "complete"], ["പൂർത്തിയായി", "complete"], ["पूरा करें", "complete"],
    ["confirm", "confirm"], ["സ്ഥിരീകരിക്കുക", "confirm"], ["पुष्टि करें", "confirm"],
    ["cancel", "cancel"], ["റദ്ദാക്കുക", "cancel"], ["रद्द करें", "cancel"],
  ])("maps %s to a bounded %s command", (phrase, kind) => {
    expect(visitCommand(phrase)).toEqual({ kind });
  });

  it.each([
    ["Mark blood work as done", "blood work", true],
    ["രക്തപരിശോധന പൂർത്തിയായി അടയാളപ്പെടുത്തുക", "രക്തപരിശോധന", true],
    ["खून की जाँच को पूरा करें।", "खून की जाँच", true],
    ["Find blood work", "blood work", false],
    ["തിരയുക രക്തപരിശോധന", "രക്തപരിശോധന", false],
    ["खोजें खून की जाँच", "खून की जाँच", false],
  ])("preserves only the search words in %s", (phrase, query, complete) => {
    expect(visitCommand(phrase)).toEqual({ kind: "find", query, complete });
  });

  it.each(["yes", "क्या करना है", "mark blood test as not done", "double my dose"])(
    "does not turn %s into approval",
    (phrase) => expect(visitCommand(phrase)).toEqual({ kind: "unsupported" }),
  );

  it("gives urgent help precedence", () => {
    expect(visitCommand("I have chest pain")).toEqual({ kind: "urgent" });
  });
});

describe("consented E5 task selection", () => {
  it("orders open tasks by due date without changing the supplied list", () => {
    const entries = [scan, done, blood];
    expect(openVisitTasks(entries).map(({ id }) => id)).toEqual([blood.id, scan.id]);
    expect(entries).toEqual([scan, done, blood]);
  });

  it("finds exact matches locally, asks permission for similar wording and declines duplicates", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const signal = new AbortController().signal;
    expect(await matchVisitTask("GET a blood test.", [blood, scan], false, signal, fetcher))
      .toEqual({ kind: "matched", id: blood.id });
    expect(await matchVisitTask("blood work", [blood, done], false, signal, fetcher)).toEqual({ kind: "needs_permission" });
    expect(await matchVisitTask(blood.text, [blood, { ...blood, id: ID(8) }], true, signal, fetcher)).toEqual({ kind: "ambiguous" });
    expect(await matchVisitTask(done.text, [done], true, signal, fetcher)).toEqual({ kind: "none" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["blood work", "രക്ത പരിശോധന", "खून की जाँच"])("sends only %s and open task titles", async (query) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ matches: [0] }));
    const result = await matchVisitTask(query, [scan, blood, done], true, new AbortController().signal, fetcher);
    expect(result).toEqual({ kind: "matched", id: blood.id });
    expect(fetcher).toHaveBeenCalledOnce();
    const [path, options] = fetcher.mock.calls[0];
    expect(path).toBe("/api/question-matches");
    expect(JSON.parse(String(options?.body))).toEqual({
      questions: [{ text: `Find the visit task about ${query}`, candidates: [0, 1] }],
      passages: [blood.text, scan.text],
    });
  });

  it.each([
    [{ matches: [null] }, "ambiguous"],
    [{ matches: [9] }, "unavailable"],
    [{ matches: [0, 1] }, "unavailable"],
    [{ matches: ["0"] }, "unavailable"],
  ])("falls back for a weak or malformed ranking %#", async (body, kind) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
    expect(await matchVisitTask("blood work", [blood, scan], true, new AbortController().signal, fetcher)).toEqual({ kind });
  });

  it("keeps manual selection available when the service fails", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("network"));
    expect(await matchVisitTask("blood work", [blood, scan], true, new AbortController().signal, fetcher))
      .toEqual({ kind: "unavailable" });
  });

  it("drops a pending result after the session is aborted", async () => {
    const ctl = new AbortController();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
      ctl.abort();
      return Response.json({ matches: [0] });
    });
    expect(await matchVisitTask("blood work", [blood, scan], true, ctl.signal, fetcher)).toEqual({ kind: "aborted" });
  });
});

async function repositories() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const consultations = new ConsultationRepository(db);
  const input = { relation: "Self", locale: "en-IN", timezone: "Asia/Kolkata" } as const;
  const first = await profiles.create({ ...input, displayName: "Meera" }, ID(20));
  const second = await profiles.create({ ...input, displayName: "Priya" }, ID(21));
  await profiles.setActive(first.id);
  return { profiles, consultations, first, second };
}

describe("source and confirmation stay profile scoped", () => {
  it("uses a saved, exact quote and the original attribution", async () => {
    const { consultations, first, second } = await repositories();
    const segment = newSegment("Get a blood test before the next visit. Bring the report.");
    const { draft } = await consultations.create({
      profileId: first.id, locale: "en-IN", source: "manual", fixtureId: null, segments: [segment],
    });
    await consultations.addRevision(first.id, draft.id, 1, [{ ...segment, speaker: "doctor", attributionSource: "user_labeled" }]);
    const revisions = await consultations.revisions(first.id, draft.id);
    const source = { segmentId: segment.id, consultationId: draft.id, revision: 2 };
    const withQuote = { ...blood, source };
    expect(walkthroughSource(withQuote, revisions, first.id)).toEqual({
      kind: "quote", text: blood.text, speaker: "doctor", locale: "en-IN",
    });
    expect(walkthroughSource({ ...withQuote, source: { ...source, revision: 1 } }, revisions, first.id))
      .toMatchObject({ speaker: "unknown" });
    expect(walkthroughSource({ ...withQuote, text: "Different wording" }, revisions, first.id))
      .toMatchObject({ text: segment.text });
    expect(walkthroughSource(withQuote, revisions, second.id)).toEqual({ kind: "missing" });
    expect(walkthroughSource(blood, revisions, first.id)).toEqual({ kind: "manual" });
    await consultations.discard(first.id, draft.id);
    await expect(consultations.revisions(first.id, draft.id)).rejects.toThrow();
  });

  it("only saves the selected task after confirmation and does not mutate a switched profile", async () => {
    const { profiles, first, second } = await repositories();
    const manager = new SessionManager(first.id);
    const session = manager.current();
    await profiles.changeVisitTask(first.id, { kind: "add", task: blood });
    await profiles.changeVisitTask(first.id, { kind: "add", task: scan });
    expect(confirmableTask(blood, (await profiles.get(first.id))?.visitTasks ?? [])).toEqual(blood);
    expect((await profiles.get(first.id))?.visitTasks).toEqual([blood, scan]);
    const change = { kind: "check", id: blood.id, completed: true, expected: blood } as const;
    await manager.commit(session, (id) => profiles.changeVisitTask(id, change));
    expect((await profiles.get(first.id))?.visitTasks).toEqual([{ ...blood, completed: true }, scan]);
    expect(confirmableTask(blood, (await profiles.get(first.id))?.visitTasks ?? [])).toBeUndefined();
    await profiles.setActive(second.id);
    manager.switchTo(second.id);
    await expect(manager.commit(session, (id) => profiles.changeVisitTask(id, change))).rejects.toThrow();
    expect((await profiles.get(second.id))?.visitTasks).toBeUndefined();
  });

  it("rejects completion when the preview no longer matches or the task was deleted", async () => {
    const { profiles, first } = await repositories();
    await profiles.changeVisitTask(first.id, { kind: "add", task: blood });
    const wrong = { ...blood, text: "A different task" };
    await expect(profiles.changeVisitTask(first.id, { kind: "check", id: blood.id, completed: true, expected: wrong }))
      .rejects.toThrow("changed before confirmation");
    await profiles.changeVisitTask(first.id, { kind: "remove", id: blood.id });
    await expect(profiles.changeVisitTask(first.id, { kind: "check", id: blood.id, completed: true, expected: blood }))
      .rejects.toThrow("changed before confirmation");
  });
});
