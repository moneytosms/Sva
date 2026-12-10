import { describe, expect, it, vi } from "vitest";
import { type AudioLike, type PlayerState, SpeechPlayer } from "../lib/voice/player";

// With no web proxy in front of the API, the browser itself accepts only a capped audio/wav reply.
const MAX = 8 * 1024 * 1024;

function setup() {
  const states: PlayerState[] = [];
  const audio: AudioLike = { src: "", onended: null, onerror: null, play: () => Promise.resolve(), pause: () => undefined };
  const fetchMock = vi.fn<typeof fetch>();
  const p = new SpeechPlayer({
    fetch: fetchMock,
    createAudio: () => audio,
    createUrl: () => "blob:1",
    revokeUrl: () => undefined,
    onState: (s) => states.push(s),
  });
  return { p, states, fetchMock };
}

describe("speak reply guard", () => {
  it("plays a small audio/wav reply from /api/speak", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(new Response(new Uint8Array(64), { headers: { "content-type": "audio/wav" } }));
    await t.p.speak("Hello", "en-IN");
    expect(t.fetchMock.mock.calls[0][0]).toBe("/api/speak");
    expect(t.states.at(-1)).toBe("playing");
  });

  it("rejects a reply that is not audio/wav", async () => {
    const t = setup();
    t.fetchMock.mockResolvedValue(new Response(new Uint8Array(64), { headers: { "content-type": "text/html" } }));
    await t.p.speak("Hello", "en-IN");
    expect(t.states.at(-1)).toBe("error");
  });

  it("rejects a reply larger than 8 MiB, declared or actual", async () => {
    const declared = setup();
    declared.fetchMock.mockResolvedValue(new Response(new Uint8Array(64), { headers: { "content-type": "audio/wav", "content-length": String(MAX + 1) } }));
    await declared.p.speak("Hello", "en-IN");
    expect(declared.states.at(-1)).toBe("error");

    const actual = setup();
    actual.fetchMock.mockResolvedValue(new Response(new Uint8Array(MAX + 1), { headers: { "content-type": "audio/wav" } }));
    await actual.p.speak("Hello", "en-IN");
    expect(actual.states.at(-1)).toBe("error");
  });
});
