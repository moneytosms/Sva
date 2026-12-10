import { describe, expect, it } from "vitest";
import { DEFAULT_END_SILENCE_MS, encodeWav16k, MIN_SPEECH_MS, NO_SPEECH_TIMEOUT_MS } from "../lib/voice/vad";

function ascii(view: DataView, offset: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += String.fromCharCode(view.getUint8(offset + i));
  return out;
}

describe("VAD constants", () => {
  it("exports expected defaults", () => {
    expect(DEFAULT_END_SILENCE_MS).toBe(900);
    expect(MIN_SPEECH_MS).toBe(250);
    expect(NO_SPEECH_TIMEOUT_MS).toBe(8000);
  });
});

describe("encodeWav16k", () => {
  it("writes a valid 44-byte RIFF/WAVE header for empty input", async () => {
    const blob = encodeWav16k(new Float32Array(0));
    expect(blob.type).toBe("audio/wav");
    expect(blob.size).toBe(44);
    const buf = await blob.arrayBuffer();
    const view = new DataView(buf);
    expect(ascii(view, 0, 4)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(36);
    expect(ascii(view, 8, 4)).toBe("WAVE");
    expect(ascii(view, 12, 4)).toBe("fmt ");
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(view, 36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(0);
  });

  it("encodes 1 second at 16 kHz mono 16-bit PCM as 44 + 32000 bytes", async () => {
    const samples = new Float32Array(16000);
    const blob = encodeWav16k(samples);
    expect(blob.size).toBe(44 + 32000);
    const view = new DataView(await blob.arrayBuffer());
    expect(view.getUint32(4, true)).toBe(36 + 32000);
    expect(view.getUint32(40, true)).toBe(32000);
  });

  it("clamps samples at +/-1.0 and converts to signed 16-bit PCM", async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, Number.NaN]);
    const blob = encodeWav16k(samples);
    expect(blob.size).toBe(44 + samples.length * 2);
    const view = new DataView(await blob.arrayBuffer());
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(16384);
    expect(view.getInt16(48, true)).toBe(-16384);
    expect(view.getInt16(50, true)).toBe(32767);
    expect(view.getInt16(52, true)).toBe(-32768);
    expect(view.getInt16(54, true)).toBe(32767);
    expect(view.getInt16(56, true)).toBe(-32768);
    expect(view.getInt16(58, true)).toBe(0);
  });
});
