import { IDBFactory } from "fake-indexeddb";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedDemoSamples } from "@/lib/db/demoSeed";
import { DoseRepository } from "@/lib/db/doses";
import { ExportRepository } from "@/lib/db/export";
import { openDb } from "@/lib/db/idb";
import { PlanRepository } from "@/lib/db/plans";
import { setCurrentMode } from "@/lib/processing/mode";
import { ProfileRepository } from "@/lib/db/profiles";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { SessionManager } from "@/lib/session/session";
import { type AgentDeps, type AgentEvent, type AgentRepos, answerConfirm, createAgentMemory, fastPath, RECORDS_CHANGED, grantAgentConsent, registerFastPath, registerTool, revokeAgentConsent, runAgentTurn } from ".";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T09:45:00+05:30"));
});
afterAll(() => void vi.useRealTimers());

let deps: AgentDeps;
let pid: string;
let doses: DoseRepository;
let fetcher: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await profiles.seedDemo();
  await seedDemoSamples(db);
  const [first] = await profiles.list();
  const profile = (await profiles.setActive(first.id))!;
  pid = profile.id;
  doses = new DoseRepository(db);
  const repos = { plans: new PlanRepository(db), doses, exporter: new ExportRepository(db) } as unknown as AgentRepos;
  fetcher = vi.fn<typeof fetch>();
  deps = { session: new SessionManager(pid), memory: createAgentMemory(), profile, repos, setLocale: async () => {}, fetch: fetcher };
  revokeAgentConsent(pid);
});

async function run(utterance: string, onEvent?: (e: AgentEvent) => void) {
  const out: AgentEvent[] = [];
  for await (const e of runAgentTurn(utterance, deps)) {
    out.push(e);
    onEvent?.(e);
  }
  return out;
}

const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const calls = (name: string, args: Record<string, unknown> = {}) => reply({ kind: "tool_calls", calls: [{ id: "c1", name, args }] });
const sent = (i: number) => JSON.parse(String(fetcher.mock.calls[i][1]?.body));

describe("fast path", () => {
  it.each([
    ["What are my medicines?", "read_medicines"],
    ["Did I take my medicine?", "read_today"],
    ["I'm at the doctor", "start_consultation"],
    ["start listening", "start_consultation"],
    ["we're done", "stop_consultation"],
    ["stop", "stop_consultation"],
    ["Remind me in a minute", "schedule_test_reminder"],
    ["find a wheelchair toilet near me", "find_places"],
    ["open settings", "navigate"],
    ["मेरी दवाएं क्या हैं", "read_medicines"],
    ["ഞാൻ മരുന്ന് കഴിച്ചോ", "read_today"],
  ])("%s -> %s", (said, name) => {
    expect(fastPath(said, "en")).toMatchObject({ name });
  });

  it("reads the arguments", () => {
    expect(fastPath("find a wheelchair toilet near me", "en")).toMatchObject({ args: { category: "public_toilet", accessible: true } });
    expect(fastPath("remind me in a minute", "en")).toMatchObject({ args: { inSeconds: 60 } });
    expect(fastPath("tell me about diet", "en")).toBeNull();
  });

  it("answers without consent or network", async () => {
    const out = await run("what are my medicines");
    expect(out.find((e) => e.type === "card")).toMatchObject({ card: { kind: "medicines" } });
    expect(out.at(-1)).toMatchObject({ type: "say" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("short-circuits urgent words", async () => {
    expect(await run("I have chest pain")).toEqual([{ type: "urgent" }]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuses a dose change on the device", async () => {
    grantAgentConsent(pid);
    const out = await run("double my dose");
    expect(out).toHaveLength(1);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("model path", () => {
  it("asks for consent first", async () => {
    expect(await run("how is my week looking")).toEqual([{ type: "unavailable", reason: "consent" }]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("runs a tool and feeds the result back", async () => {
    grantAgentConsent(pid);
    fetcher.mockResolvedValueOnce(calls("read_visit_summary")).mockResolvedValueOnce(reply({ kind: "reply", text: "Here it is." }));
    const out = await run("how is my week looking");
    expect(out.at(-1)).toEqual({ type: "say", text: "Here it is." });
    const tool = sent(1).messages.at(-1);
    expect(tool).toMatchObject({ role: "tool", toolCallId: "c1" });
    expect(Object.keys(JSON.parse(tool.content)).sort()).toEqual(["followUps", "from", "medicines", "readingsRecorded", "symptomsRecorded", "to"]);
    expect(sent(1).tools).toContain("read_today");
    expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({ "x-sva-external-consent": "true" });
  });

  it("stops after four tool hops", async () => {
    grantAgentConsent(pid);
    fetcher.mockImplementation(async () => calls("read_medicines"));
    const out = await run("how is my week looking");
    expect(out.filter((e) => e.type === "tool")).toHaveLength(4);
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(out.at(-1)).toMatchObject({ type: "say" });
  });

  it("shows only the urgent event when the server says urgent", async () => {
    grantAgentConsent(pid);
    fetcher.mockResolvedValueOnce(reply({ kind: "urgent" }));
    expect((await run("how is my week looking")).at(-1)).toEqual({ type: "urgent" });
  });

  it("drops the result when the profile switches mid-turn", async () => {
    grantAgentConsent(pid);
    fetcher.mockImplementation(async () => {
      deps.session.switchTo("other");
      return reply({ kind: "reply", text: "old profile" });
    });
    expect(await run("how is my week looking")).toEqual([{ type: "thinking" }]);
    expect(deps.memory.messages).toEqual([]);
  });
});

describe("urgent inside a tool call", () => {
  const spy = vi.fn(async () => ({ forModel: {} }));

  it("does not dispatch a tool whose arguments are urgent", async () => {
    grantAgentConsent(pid);
    registerTool("log_symptom", spy, { write: true });
    fetcher.mockResolvedValueOnce(calls("log_symptom", { text: "chest pain" }));
    expect(await run("note this down")).toEqual([{ type: "thinking" }, { type: "urgent" }]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("shows only urgent when a tool returns urgent", async () => {
    grantAgentConsent(pid);
    registerTool("add_note", async () => ({ forModel: {}, card: { kind: "note" }, say: "saved", urgent: true }), { write: true });
    fetcher.mockResolvedValueOnce(calls("add_note", { text: "hello" }));
    const out = await run("note this down");
    expect(out.map((e) => e.type)).toEqual(["thinking", "tool", "urgent"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

it("gives rules and tools the exact utterance", async () => {
  const seen: string[] = [];
  registerFastPath((said, _locale, original) => (said === "note fever since monday" ? (seen.push(original), { id: "x", name: "log_symptom", args: {} }) : null));
  registerTool("log_symptom", async (_args, ctx) => (seen.push(ctx.originalUtterance), { forModel: {} }), { write: true });
  await run("Note:  fever since Monday.");
  expect(seen).toEqual(["Note:  fever since Monday.", "Note:  fever since Monday."]);
});

describe("log_dose", () => {
  async function ask(answer: (yes: boolean) => void, yes: boolean) {
    grantAgentConsent(pid);
    const reportedIds = new Set((await doses.reports(pid)).map((r) => r.id));
    const active = await (deps.repos.plans as PlanRepository).listActive(pid);
    const plan = active.find((p) => todaysOccurrences([p], [], {}, new Date(), "Asia/Kolkata").some((o) => !reportedIds.has(o.id)))!;
    fetcher.mockResolvedValueOnce(calls("log_dose", { medicationId: plan.id, status: "taken" })).mockResolvedValueOnce(reply({ kind: "reply", text: "ok" }));
    return run("I had the morning one", (e) => e.type === "confirm" && answer(yes));
  }
  const reported = async () => (await doses.reports(pid)).filter((r) => r.id.includes(":2026-12-11:")).length;

  it("writes through the domain layer after the person says yes", async () => {
    const before = await reported();
    const out = await ask((yes) => answerConfirm(deps.memory, yes), true);
    expect(out.find((e) => e.type === "card")).toMatchObject({ card: { kind: "dose_logged", created: true } });
    expect(await reported()).toBe(before + 1);
  });

  it("tells mounted screens to re-read, only after a write", async () => {
    const page = new EventTarget();
    const heard = vi.fn();
    page.addEventListener(RECORDS_CHANGED, heard);
    vi.stubGlobal("window", page);
    await ask((yes) => answerConfirm(deps.memory, yes), false);
    expect(heard).not.toHaveBeenCalled();
    await ask((yes) => answerConfirm(deps.memory, yes), true);
    expect(heard).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("writes nothing after no", async () => {
    const before = await reported();
    await ask((yes) => answerConfirm(deps.memory, yes), false);
    expect(await reported()).toBe(before);
  });

  it("accepts a spoken yes", async () => {
    const before = await reported();
    await ask(() => void run("yes"), true);
    expect(await reported()).toBe(before + 1);
  });
});

describe("find_places empty handoff", () => {
  it("offers the category map search when no listed toilet matches", async () => {
    const out = await run("find a wheelchair toilet near me in kottayam");
    expect(out.find((e) => e.type === "card")).toMatchObject({
      card: {
        kind: "places",
        category: "public_toilet",
        district: "kottayam",
        accessibleMatched: false,
        handoffUrl: "https://www.google.com/maps/search/?api=1&query=public+toilet%2C+kottayam%2C+Kerala",
        items: [],
      },
    });
    expect(out.at(-1)).toMatchObject({
      type: "say",
      text: "I don't have a listed one yet. I can open a map search for you. The map may not show wheelchair access.",
    });
  });

  it("offers the category handoff for any empty category without wheelchair note when not asked", async () => {
    const out = await run("find a diagnostic lab");
    expect(out.find((e) => e.type === "card")).toMatchObject({
      card: {
        kind: "places",
        category: "diagnostic_lab",
        accessibleMatched: null,
        handoffUrl: "https://nabl-india.org/lab-accreditation-rds/",
        items: [],
      },
    });
    expect(out.at(-1)).toMatchObject({
      type: "say",
      text: "I don't have a listed one yet. I can open a map search for you.",
    });
  });

  it("calls searchLive when places_live consent is granted and falls back to district centre", async () => {
    const live = await import("@/lib/civic/live");
    const mode = await import("@/lib/processing/mode");
    const { grant, revoke } = await import("@/lib/consent/grants");
    grant({ profileId: pid, feature: "places_live", route: "google_places", noticeVersion: 1 });
    const modeSpy = vi.spyOn(mode, "currentMode").mockReturnValue("connected");
    const liveSpy = vi.spyOn(live, "searchLive").mockResolvedValueOnce({
      ok: true,
      data: {
        provider: "google_places",
        fetchedAt: "2026-12-13T08:00:00Z",
        results: [
          {
            providerId: "gp-1",
            name: "Kottayam Municipal Toilet",
            address: "Central Junction, Kottayam",
            lat: 9.5916,
            lng: 76.5222,
            mapsUri: "https://maps.google.com/?cid=99",
            accessibility: { entrance: "unknown", parking: "unknown", seating: "unknown", toilet: "unknown" },
          },
        ],
      },
    });
    try {
      const out = await run("find a wheelchair toilet near me in kottayam");
      expect(liveSpy).toHaveBeenCalledTimes(1);
      expect(liveSpy.mock.calls[0][0]).toEqual({
        category: "public_toilet",
        near: { lat: 9.59, lng: 76.52 },
        locality: null,
      });
      expect(out.find((e) => e.type === "card")).toMatchObject({
        card: {
          kind: "places",
          liveResults: [
            expect.objectContaining({
              providerId: "gp-1",
              name: "Kottayam Municipal Toilet",
              km: "0.3",
            }),
          ],
        },
      });
      expect(out.at(-1)).toMatchObject({
        type: "say",
        text: "I found 1 places. They are on screen. Wheelchair access is not recorded for these.",
      });
    } finally {
      liveSpy.mockRestore();
      modeSpy.mockRestore();
      revoke(pid, "places_live");
    }
  });
});

describe("device-only mode", () => {
  afterEach(() => setCurrentMode("connected"));

  it.each([false, true])("asks for the server, not for consent (consent already given: %s)", async (consented) => {
    setCurrentMode("device_only");
    if (consented) grantAgentConsent(pid);
    const out = await run("tell me something about my day");
    expect(out).toEqual([{ type: "unavailable", reason: "device_only" }]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps the on-device fast path", async () => {
    setCurrentMode("device_only");
    expect((await run("what are my medicines")).at(-1)).toMatchObject({ type: "say" });
  });

  it("reports a tool that needs the server, after its card and without a reply", async () => {
    registerTool("review_consultation", async () => ({ forModel: {}, card: { kind: "sample_offer" }, unavailable: "device_only" }));
    registerFastPath((said) => (said === "needs server" ? { id: "t", name: "review_consultation", args: {} } : null));
    const out = await run("needs server");
    expect(out.slice(-2)).toEqual([
      { type: "card", card: { kind: "sample_offer" } },
      { type: "unavailable", reason: "device_only" },
    ]);
  });
});
