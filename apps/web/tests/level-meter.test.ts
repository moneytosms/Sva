import { afterEach, describe, expect, it, vi } from "vitest";
import { createAudioLevelMeter } from "../lib/voice/level";

function fakeCtor(state: AudioContextState) {
  const close = vi.fn(async () => {});
  const createMediaElementSource = vi.fn(() => ({ connect: vi.fn() }));
  class Ctx {
    state = state;
    destination = {};
    close = close;
    createMediaElementSource = createMediaElementSource;
    createAnalyser = () => ({ fftSize: 0, connect: vi.fn(), disconnect: vi.fn(), getByteTimeDomainData: vi.fn() });
  }
  return { Ctx, close, createMediaElementSource };
}

describe("audio level meter on a playback element", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("does not route the element through a suspended context, so speech is never silenced", () => {
    const f = fakeCtor("suspended");
    vi.stubGlobal("window", {});
    vi.stubGlobal("AudioContext", f.Ctx);
    expect(createAudioLevelMeter({ source: {} as HTMLAudioElement })).toBeNull();
    expect(f.createMediaElementSource).not.toHaveBeenCalled();
    expect(f.close).toHaveBeenCalled();
  });

  it("meters the element when the context is running", () => {
    const f = fakeCtor("running");
    vi.stubGlobal("window", {});
    vi.stubGlobal("AudioContext", f.Ctx);
    expect(createAudioLevelMeter({ source: {} as HTMLAudioElement })).not.toBeNull();
    expect(f.createMediaElementSource).toHaveBeenCalledTimes(1);
  });
});
