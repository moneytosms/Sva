import { buildProposal, EMPTY_FORM } from "../lib/plan/medication";
import { activeGrant, grant, revoke, revokeAll } from "../lib/consent/grants";
import { transcribeInboxFile } from "../lib/inbox/ingest";
import { SessionManager } from "../lib/session/session";
import { ReadAloud } from "../lib/voice/readaloud";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { askCopy } from "../lib/ayu/answer";
import { sourceLabel } from "../components/consultation/labels";
import { createT } from "../lib/i18n/t";
import { type AudioLike, SpeechPlayer, type Voice } from "../lib/voice/player";
import { AddToInbox } from "../components/inbox/AddToInbox";
import { useSttCloud } from "../components/consultation/RecordConsultation";
import { ProcessingConsentSection } from "../components/settings/ProcessingConsentSection";
import { setCurrentMode } from "../lib/processing/mode";
import type { ReactElement, ReactNode } from "react";
import { cloudAvailable, cloudGrant } from "../lib/voice/cloudSpeech";

// Drive the real row and preview handlers without a DOM or network. The section's
// availability state stands in for the two completed status requests.
const ui = vi.hoisted(() => ({
  ocr: false, preview: undefined as unknown,
  switches: [] as Array<(selected: boolean) => void>,
  cancel: () => {}, notNow: () => {}, allow: () => {},
}));
vi.mock("@/components/ui/Switch", () => ({
  Switch: ({ children, onChange }: { children: ReactNode; onChange: (v: boolean) => void }) => {
    ui.switches.push(onChange);
    return children;
  },
}));
vi.mock("@/components/ui/Sheet", () => ({
  Sheet: ({ children, onClose }: { children: ReactNode; onClose: () => void }) => {
    ui.cancel = onClose;
    const actions = (children as ReactElement[]).at(-1) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>;
    ui.notNow = actions.props.children[0].props.onClick;
    ui.allow = actions.props.children[1].props.onClick;
    return children;
  },
}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useState: (init: unknown) => init === undefined ? [ui.preview, (v: unknown) => { ui.preview = v; }]
    : [typeof init === "function" ? (init as () => unknown)() : init === null ? { speech: true, ocr: ui.ocr } : init, () => {}],
  useEffect: () => {},
}));
vi.mock("@/lib/i18n", () => ({ useT: () => createT("en-IN") }));
vi.mock("@/components/ProfileProvider", () => ({ useProfiles: () => ({ active: { id: "a", displayName: "Example" } }), useSession: () => ({ id: "session", profileId: "a", signal: new AbortController().signal }) }));
vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const caps = (cloud: { provider: "sarvam" | "azure" | null; userKeysAllowed: boolean }, external = true) => ({
  schemaVersion: "1.0",
  stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
  tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
  extraction: { provider: "rules", mode: "local", state: "ready" },
  fixturesAvailable: true,
  externalProvidersAllowed: external,
  cloud,
  limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
});
const serve = (c: ReturnType<typeof caps>) => cloudAvailable((async () => Response.json(c)) as unknown as typeof fetch);
const html = () => {
  ui.switches = [];
  return renderToStaticMarkup(createElement(ProcessingConsentSection));
};

afterEach(async () => {
  ui.preview = undefined;
  ui.ocr = false;
  setCurrentMode("connected");
  revokeAll();
  await serve(caps({ provider: null, userKeysAllowed: false }, false));
});

describe("cloud speech section", () => {
  it("names Sarvam, shows the processing place and never a key field", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: true }));
    const out = html();
    expect(out).toContain("Sarvam AI");
    expect(out).toContain("External provider");
    expect(out).toContain("Original audio");
    expect(out).toContain("Text for speech");
    expect(ui.switches).toHaveLength(3);
    expect(out).not.toContain("<input id=");
    expect(out).not.toContain('type="password"');
  });

  it.each(["short_stt", "consultation_stt", "playback", "ocr"] as const)("previews, cancels, grants and revokes only %s", async (feature) => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    ui.ocr = true;
    const index = ["short_stt", "consultation_stt", "playback", "ocr"].indexOf(feature);
    expect(html()).toContain("Microsoft Azure");
    ui.switches[index](true);
    expect(html()).toContain("Not now");
    expect(activeGrant("a", feature)).toBeNull();
    ui.notNow();
    expect(html()).not.toContain("Not now");
    expect(activeGrant("a", feature)).toBeNull();
    ui.switches[index](true);
    ui.cancel();
    expect(html()).not.toContain("Not now");
    expect(activeGrant("a", feature)).toBeNull();
    ui.switches[index](true);
    expect(html()).toContain("Allow");
    ui.allow();
    expect(activeGrant("a", feature)?.route).toBe(feature === "ocr" ? "azure-document-intelligence" : "sarvam");
    expect(activeGrant("b", feature)).toBeNull();
    expect(activeGrant("a", index === 0 ? "consultation_stt" : "short_stt")).toBeNull();
    html();
    ui.switches[index](false);
    expect(activeGrant("a", feature)).toBeNull();
  });

  it("refuses a stale preview after entering device-only mode", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    html();
    ui.switches[0](true);
    html();
    setCurrentMode("device_only");
    ui.allow();
    expect(activeGrant("a", "short_stt")).toBeNull();
  });

  it("names Azure", async () => {
    await serve(caps({ provider: "azure", userKeysAllowed: false }));
    expect(html()).toContain("Microsoft Azure Speech");
  });

  it("stays hidden when no provider is reported", async () => {
    await serve(caps({ provider: null, userKeysAllowed: false }));
    expect(html()).toBe("");
  });
});

describe("late cloud results", () => {
  const PROFILE = "33333333-3333-4333-8333-333333333333";
  const allow = async (feature: "playback" | "short_stt") => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    grant({ profileId: PROFILE, feature, route: "sarvam", noticeVersion: 1 });
  };

  it("drops speech that arrives after the playback grant is revoked", async () => {
    await allow("playback");
    const built = buildProposal("11111111-1111-4111-8111-111111111111", { ...EMPTY_FORM, name: "Metformin" }, {});
    if (!built.success) throw new Error("bad proposal");
    let reply!: (r: Response) => void;
    const requests: Headers[] = [];
    const createAudio = vi.fn();
    const ra = new ReadAloud({
      fetch: (async (url: string, init?: RequestInit) => {
        if (url === "/api/capabilities") return Response.json(caps({ provider: "sarvam", userKeysAllowed: false }));
        requests.push(new Headers(init?.headers));
        return new Promise<Response>((r) => (reply = r));
      }) as unknown as typeof fetch,
      createAudio,
      createUrl: () => "blob:x",
      revokeUrl: () => {},
      onView: () => {},
    });
    const m = new SessionManager(PROFILE);
    const done = ra.play(built.data, "en-IN", 1, m.current(), (s, p) => m.guard(s, p));
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    // Exactly these headers: consent, and no user key.
    expect([...requests[0].keys()].sort()).toEqual(["content-type", "x-sva-external-consent"]);
    revoke(PROFILE, "playback");
    reply(new Response(wav(), { headers: { "content-type": "audio/wav" } }));
    await done;
    expect(createAudio).not.toHaveBeenCalled();
    expect(ra.current().state).toBe("idle");
  });

  it("drops an inbox transcript that arrives after its grant is revoked", async () => {
    await allow("short_stt");
    const m = new SessionManager(PROFILE);
    const r = await transcribeInboxFile(new File([new Uint8Array([1])], "a.wav", { type: "audio/wav" }), {
      session: m.current(),
      isCurrent: (s) => m.isCurrent(s),
      locale: "en-IN",
      isConsultation: false,
      participantAttestation: false,
      cloud: true,
      grant: cloudGrant(PROFILE, "short_stt"),
      fetch: (async () => {
        revoke(PROFILE, "short_stt");
        return Response.json({});
      }) as unknown as typeof fetch,
    });
    expect(r).toEqual({ ok: false, failure: "stale" });
  });
});

const { revokeDeletedGrants, revokeGrantsOnProfileChange } = await vi.importActual<typeof import("../components/ProfileProvider")>("../components/ProfileProvider");

describe("grants end with the active profile", () => {
  const consent = (profileId: string) => grant({ profileId, feature: "playback", route: "sarvam", noticeVersion: 1 });

  it("revokes on every session profile change: another profile, sign-out fallback, none", () => {
    const m = new SessionManager(null);
    revokeGrantsOnProfileChange(m);
    m.switchTo("a");
    consent("a");
    m.invalidate();
    expect(activeGrant("a", "playback")).not.toBeNull();
    // Add dependant, create profile and the owner fallback all switch the session like this.
    m.switchTo("dependant");
    expect(activeGrant("a", "playback")).toBeNull();
    consent("dependant");
    m.switchTo(null);
    expect(activeGrant("dependant", "playback")).toBeNull();
  });

  it("revokes on delete and reset even when the same profile id comes back", () => {
    consent("demo");
    consent("other");
    revokeDeletedGrants({ kind: "consultation", profileId: "demo", consultationId: "c" });
    expect(activeGrant("demo", "playback")).not.toBeNull();
    revokeDeletedGrants({ kind: "profile", profileId: "demo" });
    expect(activeGrant("demo", "playback")).toBeNull();
    expect(activeGrant("other", "playback")).not.toBeNull();
    revokeDeletedGrants({ kind: "reset" });
    expect(activeGrant("other", "playback")).toBeNull();
  });
});

describe("consultation consent sheet destination", () => {
  const session = new SessionManager("a").current();
  const shown = () => renderToStaticMarkup(createElement(() => String(useSttCloud(session, "consultation_stt"))));

  // Effects do not run here, so this is the sheet before its own capability check returns.
  it("says cloud whenever the sender would use it, before its own check returns", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    expect(shown()).toBe("false");
    grant({ profileId: "a", feature: "consultation_stt", route: "sarvam", noticeVersion: 1 });
    expect(cloudGrant("a", "consultation_stt")).not.toBeNull();
    expect(shown()).toBe("true");
    revoke("a", "consultation_stt");
    expect(shown()).toBe("false");
  });
});

describe("inbox processing place hint", () => {
  const shown = () => renderToStaticMarkup(createElement(AddToInbox, { onAdded: () => {} }));
  const cloud = createT("en-IN")("inbox.place.cloud");
  const local = createT("en-IN")("inbox.place.local");

  it("follows the grant the upload reads, before its own check returns", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    // The box starts on a single-speaker note, so a consultation grant does not count.
    grant({ profileId: "a", feature: "consultation_stt", route: "sarvam", noticeVersion: 1 });
    expect(shown()).toContain(local);
    grant({ profileId: "a", feature: "short_stt", route: "sarvam", noticeVersion: 1 });
    expect(shown()).toContain(cloud);
    expect(shown()).not.toContain(local);
    revoke("a", "short_stt");
    expect(shown()).toContain(local);
  });
});

const wav = () => {
  const b = new Uint8Array(200);
  b.set([..."RIFF"].map((c) => c.charCodeAt(0)), 0);
  b.set([..."WAVE"].map((c) => c.charCodeAt(0)), 8);
  return new Blob([b], { type: "audio/wav" });
};

function player(speechHeaders?: () => Record<string, string>, fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response())) {
  const voices: Voice[] = [];
  const audio: AudioLike = { src: "", onended: null, onerror: null, play: async () => {}, pause: () => {} };
  const p = new SpeechPlayer({
    fetch: fetchMock as unknown as typeof fetch,
    createAudio: () => audio,
    createUrl: () => "blob:x",
    revokeUrl: () => {},
    onState: () => {},
    onVoice: (v) => voices.push(v),
    speechHeaders,
  });
  return { p, voices };
}

describe("speech request headers", () => {
  it("replays local audio after cloud consent is turned off", async () => {
    let consent = true;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => new Response(wav(), {
      headers: { "content-type": "audio/wav", "x-sva-voice": new Headers(init?.headers).has("X-Sva-External-Consent") ? "sarvam" : "espeak" },
    }));
    const { p, voices } = player((): Record<string, string> => consent ? { "X-Sva-External-Consent": "true" } : {}, fetchMock);
    await p.speak("Hello.", "en-IN");
    consent = false;
    await p.speak("Hello.", "en-IN");
    expect(voices).toEqual(["sarvam", "espeak"]);
  });

  it("sends the consent header only when the provider supplies it", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(wav(), { headers: { "content-type": "audio/wav", "x-sva-voice": "sarvam" } }));
    const cloud = player(() => ({ "X-Sva-External-Consent": "true" }), fetchMock);
    await cloud.p.speak("Hello.", "en-IN");
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({
      "content-type": "application/json",
      "X-Sva-External-Consent": "true",
    });
    expect(cloud.voices).toEqual(["sarvam"]);

    const off = vi.fn(async (_url: string, _init?: RequestInit) => new Response(wav(), { headers: { "content-type": "audio/wav" } }));
    const local = player(() => ({}), off);
    await local.p.speak("Hello.", "en-IN");
    expect(off.mock.calls[0][1]?.headers).toEqual({ "content-type": "application/json" });
    expect(local.voices).toEqual(["espeak"]);
  });
});

describe("localized Ask Ayu copy", () => {
  it("has English, Malayalam and Hindi lines, and fills in the length limit", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"] as const) {
      const c = askCopy(locale);
      for (const line of [c.gone, c.failed, c.readFailed, c.tooLong(500)]) expect(line.length).toBeGreaterThan(0);
      expect(c.tooLong(500)).toContain("500");
    }
    expect(askCopy("ml-IN").failed).not.toBe(askCopy("en-IN").failed);
    expect(askCopy("hi-IN").gone).not.toBe(askCopy("en-IN").gone);
  });
});

describe("transcript source label", () => {
  it("names Sarvam for cloud transcripts", () => {
    expect(sourceLabel({ source: "cloud" })).toBe("Recording, transcribed by Sarvam (cloud)");
    expect(sourceLabel({ source: "local" })).toBe("Recording, transcribed by Sva");
  });
});
