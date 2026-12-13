import { describe, expect, it, vi } from "vitest";
import { transcribeVisitOnServer } from "@/lib/consultation/serverVisit";
import type { VisitRecording } from "@/lib/db/visitAudio";

const id = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c01";
const recording: Pick<VisitRecording, "locale" | "parts"> = {
  locale: "en-IN",
  parts: [{ part: 0, offsetMs: 5000, durationMs: 95000, mimeType: "audio/webm", bytes: 1 }],
};
function reply() {
  return Response.json({
    schemaVersion: "1.0", requestId: id, source: "local", localeDetected: "en-IN", durationMs: 1000,
    segments: [{ id, text: "Review in two weeks.", startMs: 100, endMs: 900, speaker: "unknown", attributionSource: "none" }],
    warnings: [],
  });
}
function setup() {
  return {
    recording, signal: new AbortController().signal, isConnected: () => true,
    readPart: vi.fn(async () => new Blob(["audio"])),
    decode: vi.fn(async () => new Float32Array(95 * 16000)),
    endpoint: () => "/api/transcribe",
    fetcher: vi.fn<typeof fetch>(async () => reply()),
  };
}
describe("whole visit transcription on the Sva server", () => {
  it("uses capped local-service requests and keeps offsets and unknown speaker roles", async () => {
    const args = setup();
    const segments = await transcribeVisitOnServer(args);
    expect(segments.map(({ startMs }) => startMs)).toEqual([5100, 95100]);
    expect(new Set(segments.map(({ id }) => id)).size).toBe(2);
    expect(segments.every(segment => segment.speaker === "unknown")).toBe(true);
    const form = args.fetcher.mock.calls[0][1]?.body;
    if (!(form instanceof FormData)) throw new Error("Expected a multipart form.");
    expect((form.get("audio") as Blob).size).toBe(44 + 90 * 16000 * 2);
    expect(JSON.parse(String(form.get("metadata")))).toMatchObject({
      processing: "local", participantAttestation: true, externalProcessingConsent: false,
    });
  });

  it("sends nothing in device-only mode", async () => {
    const args = { ...setup(), isConnected: () => false };
    await expect(transcribeVisitOnServer(args)).rejects.toThrow();
    expect(args.fetcher).not.toHaveBeenCalled();
    expect(args.readPart).not.toHaveBeenCalled();
  });

  it("drops late responses after cancellation", async () => {
    const ctl = new AbortController();
    const args = { ...setup(), signal: ctl.signal };
    args.fetcher.mockImplementationOnce(async () => { ctl.abort(); return reply(); });
    await expect(transcribeVisitOnServer(args)).rejects.toMatchObject({ name: "AbortError" });
    expect(args.fetcher).toHaveBeenCalledTimes(1);
  });

  it("rejects a failed window instead of returning a partial transcript", async () => {
    const args = setup();
    args.fetcher.mockImplementationOnce(async () => reply());
    args.fetcher.mockImplementationOnce(async () => new Response(null, { status: 503 }));
    await expect(transcribeVisitOnServer(args)).rejects.toThrow();
  });
});
