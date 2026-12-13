import { describe, expect, it, vi } from "vitest";
import { type AudioLike, type PlayerState, SpeechPlayer, VOICE_HEADERS, VOICE_LABEL } from "../lib/voice/player";

class FakeAudio implements AudioLike {
  src = "";
  onended: ((ev: Event) => void) | null = null;
  onerror: ((ev: Event | string) => void) | null = null;
  paused = true;
  constructor(private readonly playImpl: () => Promise<void>) {}
  play() {
    return this.playImpl().then(() => {
      this.paused = false;
    });
  }
  pause() {
    this.paused = true;
  }
}

const wavResponse = () => new Response(new Uint8Array([82, 73, 70, 70]), { headers: { "content-type": "audio/wav" } });

function setup(play: () => Promise<void> = () => Promise.resolve(), lookup?: (t: string, l: string) => string | null, preferDeviceVoice = false) {
  const taps: (AudioLike | null)[] = [];
  const states: [PlayerState, string | undefined][] = [];
  const audios: FakeAudio[] = [];
  const revoked: string[] = [];
  let n = 0;
  const fetchMock = vi.fn<typeof fetch>();
  const voices: string[] = [];
  const p = new SpeechPlayer({
    fetch: fetchMock,
    lookup,
    preferDeviceVoice,
    onAudioElement: (el) => taps.push(el),
    onVoice: (v) => voices.push(v),
    createAudio: () => {
      const a = new FakeAudio(play);
      audios.push(a);
      return a;
    },
    createUrl: () => `blob:${++n}`,
    revokeUrl: (u) => revoked.push(u),
    onState: (s, m) => states.push([s, m]),
  });
  return { p, taps, states, audios, revoked, fetchMock, voices, last: () => states.at(-1)?.[0] };
}

describe("SpeechPlayer", () => {
  it("fetches, plays, and cleans up when playback ends", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    expect(t.states.map((s) => s[0])).toEqual(["loading", "playing"]);
    expect(JSON.parse(t.fetchMock.mock.calls[0][1]!.body as string)).toEqual({ text: "Hello", locale: "en-IN" });
    t.audios[0].onended!(new Event("ended"));
    expect(t.last()).toBe("idle");
    expect(t.revoked).toEqual(["blob:1"]);
  });

  it("replays the same text from cache without another request", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    t.audios[0].onended!(new Event("ended"));
    await t.p.speak("Hello", "en-IN");
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
    expect(t.last()).toBe("playing");
    await t.p.speak("Hello", "hi-IN");
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
  });

  it("stop pauses audio, revokes the URL and returns to idle", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    t.p.stop();
    expect(t.audios[0].paused).toBe(true);
    expect(t.audios[0].onended).toBeNull();
    expect(t.revoked).toEqual(["blob:1"]);
    expect(t.last()).toBe("idle");
  });

  it("drops a late response after stop", async () => {
    const t = setup();
    let resolve!: (r: Response) => void;
    t.fetchMock.mockImplementation((_, init) => {
      init!.signal!.addEventListener("abort", () => {});
      return new Promise((r) => (resolve = r));
    });
    const pending = t.p.speak("Hello", "en-IN");
    t.p.stop();
    resolve(wavResponse());
    await pending;
    expect(t.audios).toHaveLength(0);
    expect(t.last()).toBe("idle");
    expect(t.fetchMock.mock.calls[0][1]!.signal!.aborted).toBe(true);
  });

  it("drops a late response when the session is invalidated (profile switch)", async () => {
    const t = setup();
    const session = new AbortController();
    let resolve!: (r: Response) => void;
    t.fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const pending = t.p.speak("Hello", "en-IN", session.signal);
    session.abort("profile_switch");
    resolve(wavResponse());
    await pending;
    expect(t.audios).toHaveLength(0);
    expect(t.states.map((s) => s[0])).toEqual(["loading", "idle"]);
  });

  it("a newer request supersedes an older one", async () => {
    const t = setup();
    const resolvers: ((r: Response) => void)[] = [];
    t.fetchMock.mockImplementation(() => new Promise((r) => resolvers.push(r)));
    const first = t.p.speak("One", "en-IN");
    const second = t.p.speak("Two", "en-IN");
    resolvers[1](wavResponse());
    resolvers[0](wavResponse());
    await Promise.all([first, second]);
    expect(t.audios).toHaveLength(1);
    expect(t.last()).toBe("playing");
  });

  it("recovers from blocked autoplay with resume()", async () => {
    let allow = false;
    const t = setup(() => (allow ? Promise.resolve() : Promise.reject(new DOMException("blocked", "NotAllowedError"))));
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    expect(t.states.at(-1)).toEqual(["blocked", "Your browser blocked playback. Press Play to hear Ayu."]);
    allow = true;
    await t.p.resume();
    expect(t.last()).toBe("playing");
    expect(t.audios).toHaveLength(1);
  });

  it("shows the server's error message, or a generic one", async () => {
    const t = setup();
    const env = { error: { code: "PROVIDER_UNAVAILABLE", message: "Local speech is unavailable.", retryable: true }, requestId: crypto.randomUUID() };
    t.fetchMock.mockResolvedValueOnce(Response.json(env, { status: 503 }));
    await t.p.speak("Hello", "en-IN");
    expect(t.states.at(-1)).toEqual(["error", "Local speech is unavailable."]);
    t.fetchMock.mockRejectedValueOnce(new TypeError("network"));
    await t.p.speak("Hello", "en-IN");
    expect(t.states.at(-1)?.[0]).toBe("error");
    expect(t.audios).toHaveLength(0);
  });

  it("refuses oversized audio before buffering or playing", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([82, 73, 70, 70]), {
        headers: { "content-type": "audio/wav", "content-length": String(9 * 1024 * 1024) },
      }),
    );
    await t.p.speak("Hello", "en-IN");
    expect(t.states.at(-1)).toEqual(["error", "Ayu could not speak just now. The text is shown above."]);
    expect(t.audios).toHaveLength(0);
  });

  it("decode failure during playback ends in error and cleans up", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    t.audios[0].onerror!(new Event("error"));
    expect(t.last()).toBe("error");
    expect(t.revoked).toEqual(["blob:1"]);
  });

  it("plays pre-rendered audio for a known phrase without calling the speech API", async () => {
    const t = setup(undefined, (text, l) => (text === "Hello" && l === "ml-IN" ? "/audio/ayu/welcome.ml-IN.wav" : null));
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "ml-IN");
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
    expect(t.fetchMock.mock.calls[0][0]).toBe("/audio/ayu/welcome.ml-IN.wav");
    expect(t.voices).toEqual(["prerendered"]);
    expect(t.last()).toBe("playing");
    t.audios[0].onended!(new Event("ended"));
    await t.p.speak("Hello", "ml-IN");
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
    expect(t.voices).toEqual(["prerendered", "prerendered"]);
  });

  it("falls back to eSpeak when the pre-rendered file is missing", async () => {
    const t = setup(undefined, () => "/audio/ayu/missing.wav");
    t.fetchMock.mockResolvedValueOnce(new Response("not found", { status: 404, headers: { "content-type": "text/html" } }));
    t.fetchMock.mockResolvedValueOnce(wavResponse());
    await t.p.speak("Hello", "en-IN");
    expect(t.fetchMock.mock.calls.map((c) => c[0])).toEqual(["/audio/ayu/missing.wav", "/api/speak"]);
    expect(t.voices).toEqual(["espeak"]);
    expect(t.last()).toBe("playing");
  });

  it("drops a late pre-rendered response after a profile switch", async () => {
    const t = setup(undefined, () => "/audio/ayu/welcome.ml-IN.wav");
    const session = new AbortController();
    let resolve!: (r: Response) => void;
    t.fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    const pending = t.p.speak("Hello", "ml-IN", session.signal);
    session.abort("profile_switch");
    resolve(wavResponse());
    await pending;
    expect(t.audios).toHaveLength(0);
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
  });
});

const S1 = "Your next visit is on 12 January at the clinic.";
const S2 = "Bring your blood test reports with you that day.";
const S3 = "Ask the front desk if you need help finding the room.";
const REPLY = `${S1} ${S2} ${S3}`;
// Drain every pending microtask with one macrotask hop. A fixed count of
// Promise.resolve() ticks is fragile: Response.blob() resolves in a different
// number of ticks on different Node versions, so chunk playback could still be
// pending when the test fires "ended".
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const bodyOf = (t: ReturnType<typeof setup>, i: number) => JSON.parse(t.fetchMock.mock.calls[i][1]!.body as string) as { text: string };
const voiced = (v: string) => new Response(new Uint8Array([82, 73, 70, 70]), { headers: { "content-type": "audio/wav", "x-sva-voice": v } });

function controlled(t: ReturnType<typeof setup>) {
  const pending: ((r: Response) => void)[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  t.fetchMock.mockImplementation((_, init) => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    return new Promise((resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      pending.push((r) => {
        inFlight--;
        resolve(r);
      });
    });
  });
  return { pending, max: () => maxInFlight };
}

describe("SpeechPlayer sentence chunks", () => {
  it("requests only the first sentence before playback starts, then prefetches one ahead", async () => {
    const t = setup();
    const c = controlled(t);
    const speaking = t.p.speak(REPLY, "en-IN");
    await flush();
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
    expect(bodyOf(t, 0).text).toBe(S1);
    expect(t.audios).toHaveLength(0);
    c.pending[0](wavResponse());
    await speaking;
    await flush();
    expect(t.audios).toHaveLength(1);
    expect(t.audios[0].paused).toBe(false);
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    expect(bodyOf(t, 1).text).toBe(S2);
    c.pending[1](wavResponse());
    await flush();
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    t.audios[0].onended!(new Event("ended"));
    await flush();
    expect(t.audios).toHaveLength(2);
    expect(t.fetchMock).toHaveBeenCalledTimes(3);
    expect(bodyOf(t, 2).text).toBe(S3);
    c.pending[2](wavResponse());
    await flush();
    t.audios[1].onended!(new Event("ended"));
    await flush();
    t.audios[2].onended!(new Event("ended"));
    await flush();
    expect(c.max()).toBe(1);
    expect(t.states.map((s) => s[0])).toEqual(["loading", "playing", "idle"]);
    expect(t.revoked).toEqual(["blob:1", "blob:2", "blob:3"]);
  });

  it("keeps playing while waiting for a slow next chunk, with no idle flicker", async () => {
    const chunks: [number, number][] = [];
    const t = setup();
    const c = controlled(t);
    const p = new SpeechPlayer({
      fetch: t.fetchMock, createAudio: () => {
        const a = new FakeAudio(() => Promise.resolve());
        t.audios.push(a);
        return a;
      },
      createUrl: (() => {
        let n = 0;
        return () => `blob:${++n}`;
      })(),
      revokeUrl: (u) => t.revoked.push(u), onState: (s, m) => t.states.push([s, m]), onChunk: (i, n) => chunks.push([i, n]),
    });
    const speaking = p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    c.pending[0](wavResponse());
    await speaking;
    await flush();
    t.audios[0].onended!(new Event("ended"));
    await flush();
    expect(t.states.map((s) => s[0])).toEqual(["loading", "playing"]);
    c.pending[1](wavResponse());
    await flush();
    expect(t.audios).toHaveLength(2);
    t.audios[1].onended!(new Event("ended"));
    expect(t.states.map((s) => s[0])).toEqual(["loading", "playing", "idle"]);
    expect(chunks).toEqual([[0, 2], [1, 2]]);
  });

  it("stop mid-queue pauses audio, aborts the in-flight fetch, revokes URLs and drops the late response", async () => {
    const t = setup();
    const c = controlled(t);
    const speaking = t.p.speak(REPLY, "en-IN");
    await flush();
    c.pending[0](wavResponse());
    await speaking;
    await flush();
    t.p.stop();
    expect(t.audios[0].paused).toBe(true);
    expect(t.fetchMock.mock.calls[1][1]!.signal!.aborted).toBe(true);
    expect(t.revoked).toEqual(["blob:1"]);
    c.pending[1](wavResponse());
    await flush();
    expect(t.audios).toHaveLength(1);
    expect(t.last()).toBe("idle");
  });

  it("a session abort mid-queue does the same", async () => {
    const t = setup();
    const c = controlled(t);
    const session = new AbortController();
    const speaking = t.p.speak(REPLY, "en-IN", session.signal);
    await flush();
    c.pending[0](wavResponse());
    await speaking;
    await flush();
    session.abort("profile_switch");
    expect(t.audios[0].paused).toBe(true);
    expect(t.fetchMock.mock.calls[1][1]!.signal!.aborted).toBe(true);
    expect(t.revoked).toEqual(["blob:1"]);
    c.pending[1](wavResponse());
    t.audios[0].onended?.(new Event("ended"));
    await flush();
    expect(t.audios).toHaveLength(1);
    expect(t.last()).toBe("idle");
  });

  it("a failed later chunk ends with the could-not-finish message; a failed first chunk keeps FAILED", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValueOnce(wavResponse()).mockRejectedValueOnce(new TypeError("network"));
    await t.p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    t.audios[0].onended!(new Event("ended"));
    await flush();
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    expect(t.states.at(-1)).toEqual(["error", "Ayu could not finish speaking. The text is shown above."]);
    expect(t.revoked).toEqual(["blob:1"]);
    t.fetchMock.mockRejectedValueOnce(new TypeError("network"));
    await t.p.speak(`${S2} ${S3}`, "en-IN");
    expect(t.states.at(-1)).toEqual(["error", "Ayu could not speak just now. The text is shown above."]);
  });

  it("retries a BUSY later chunk once after 400 ms", async () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const busy = () => Response.json({ error: { code: "BUSY", message: "Busy.", retryable: true }, requestId: crypto.randomUUID() }, { status: 429 });
      t.fetchMock.mockResolvedValueOnce(wavResponse()).mockResolvedValueOnce(busy()).mockResolvedValueOnce(wavResponse());
      await t.p.speak(`${S1} ${S2}`, "en-IN");
      await vi.advanceTimersByTimeAsync(399);
      expect(t.fetchMock).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(t.fetchMock).toHaveBeenCalledTimes(3);
      t.audios[0].onended!(new Event("ended"));
      await vi.advanceTimersByTimeAsync(0);
      expect(t.audios).toHaveLength(2);
      expect(t.last()).toBe("playing");
    } finally {
      vi.useRealTimers();
    }
  });

  it("maps the x-sva-voice header to the voice label", async () => {
    for (const [header, voice] of [["piper", "piper"], ["azure", "azure"], ["sarvam", "sarvam"], ["espeak", "espeak"], ["mystery", "espeak"]]) {
      const t = setup();
      t.fetchMock.mockResolvedValue(voiced(header));
      await t.p.speak(`Hello ${header}`, "en-IN");
      expect(t.voices).toEqual([voice]);
    }
    expect(VOICE_HEADERS.piper).toBe("piper");
    expect(VOICE_LABEL.piper).toBe("Local natural voice");
    expect(VOICE_LABEL.azure).toBe("Azure natural voice");
  });

  it("plays a pre-rendered file for the whole text as one chunk", async () => {
    const t = setup(undefined, () => "/audio/ayu/welcome.en-IN.wav");
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak(REPLY, "en-IN");
    await flush();
    expect(t.fetchMock.mock.calls.map((c) => c[0])).toEqual(["/audio/ayu/welcome.en-IN.wav"]);
    expect(t.audios).toHaveLength(1);
    t.audios[0].onended!(new Event("ended"));
    expect(t.last()).toBe("idle");
  });

  it("Play again reuses every cached chunk; edited text refetches", async () => {
    const t = setup();
    t.fetchMock.mockImplementation(() => Promise.resolve(wavResponse()));
    await t.p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    t.audios[0].onended!(new Event("ended"));
    await flush();
    t.audios[1].onended!(new Event("ended"));
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    await t.p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    t.audios[2].onended!(new Event("ended"));
    await flush();
    expect(t.audios).toHaveLength(4);
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    await t.p.speak(`${S1} ${S3}`, "en-IN");
    // Refetches chunk 1, then prefetches chunk 2 once chunk 1 plays.
    expect(t.fetchMock).toHaveBeenCalledTimes(4);
    expect(bodyOf(t, 2).text).toBe(S1);
  });

  it("does not cache a cloud utterance where any chunk fell back to eSpeak", async () => {
    const t = setup();
    const p = new SpeechPlayer({
      fetch: t.fetchMock, createAudio: () => {
        const a = new FakeAudio(() => Promise.resolve());
        t.audios.push(a);
        return a;
      },
      createUrl: () => "blob:x", revokeUrl: () => {}, onState: (s, m) => t.states.push([s, m]),
      speechHeaders: () => ({ "X-Sva-External-Consent": "true" }),
    });
    t.fetchMock.mockResolvedValueOnce(voiced("sarvam")).mockResolvedValueOnce(voiced("espeak"));
    await p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    t.audios[0].onended!(new Event("ended"));
    await flush();
    t.audios[1].onended!(new Event("ended"));
    t.fetchMock.mockResolvedValue(voiced("sarvam"));
    await p.speak(`${S1} ${S2}`, "en-IN");
    expect(t.fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("blocked autoplay on chunk 1 reports blocked and resume plays from chunk 1", async () => {
    let allow = false;
    const t = setup(() => (allow ? Promise.resolve() : Promise.reject(new DOMException("blocked", "NotAllowedError"))));
    t.fetchMock.mockImplementation(() => Promise.resolve(wavResponse()));
    await t.p.speak(`${S1} ${S2}`, "en-IN");
    await flush();
    expect(t.last()).toBe("blocked");
    expect(t.fetchMock).toHaveBeenCalledTimes(1);
    allow = true;
    await t.p.resume();
    await flush();
    expect(t.audios).toHaveLength(1);
    expect(t.audios[0].paused).toBe(false);
    expect(t.last()).toBe("playing");
    expect(t.fetchMock).toHaveBeenCalledTimes(2);
    t.audios[0].onended!(new Event("ended"));
    await flush();
    expect(t.audios).toHaveLength(2);
  });

  it("taps each chunk's audio on play and null on ended, error, stop and session abort (#129)", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(wavResponse());
    await t.p.speak("Hello", "en-IN");
    expect(t.taps).toEqual([t.audios[0]]);
    t.audios[0].onended!(new Event("ended"));
    expect(t.taps).toEqual([t.audios[0], null]);

    const e = setup();
    e.fetchMock.mockResolvedValue(wavResponse());
    await e.p.speak("Hello", "en-IN");
    e.audios[0].onerror!("boom");
    expect(e.taps).toEqual([e.audios[0], null]);

    const s = setup();
    s.fetchMock.mockResolvedValue(wavResponse());
    await s.p.speak("Hello", "en-IN");
    s.p.stop();
    expect(s.taps).toEqual([s.audios[0], null]);

    const a = setup();
    const session = new AbortController();
    a.fetchMock.mockResolvedValue(wavResponse());
    await a.p.speak("Hello", "en-IN", session.signal);
    session.abort("profile_switch");
    expect(a.taps).toEqual([a.audios[0], null]);
  });

  it("reports null, never an element, when the device voice speaks (#129)", async () => {
    const speech = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [{ localService: true, lang: "en-IN" }] };
    vi.stubGlobal("window", { speechSynthesis: speech });
    vi.stubGlobal("SpeechSynthesisUtterance", vi.fn());
    try {
      const t = setup(undefined, undefined, true);
      await t.p.speak("Hello", "en-IN");
      (speech.speak.mock.calls[0][0] as { onstart: () => void }).onstart();
      expect(t.states.map((x) => x[0])).toEqual(["loading", "playing"]);
      expect(t.taps).toEqual([null]);
      expect(t.audios).toHaveLength(0);
      t.p.stop();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
