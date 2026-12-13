import type { TranscriptRevision } from "@sva/contracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { extractRequest, ExtractUnavailable, requestExtractAt, suggestFollowUps, suggestMedications } from "../lib/consultation/extract";
import * as rules from "../lib/consultation/rules";
import { newSegment } from "../lib/consultation/segments";
import { SessionManager, StaleSessionError } from "../lib/session/session";
import * as mode from "../lib/processing/mode";

const transcript: TranscriptRevision = {
  consultationId: crypto.randomUUID(), profileId: crypto.randomUUID(), revision: 1, source: "local", locale: "en-IN",
  segments: [
    newSegment("Continue metformin 500 mg. Take one tablet after breakfast every day."),
    newSegment("Take amlodipine 5 mg every day."),
    newSegment("Come back in two weeks."),
  ],
};
const options = {
  sessionId: crypto.randomUUID(), consultationAt: "2026-11-30T05:00:00Z", timezone: "Asia/Kolkata",
  signal: new AbortController().signal,
};
const response = () => rules.extractLocal(extractRequest(transcript, options.sessionId, options.consultationAt, options.timezone));
const unavailable = (code: string, status = 503) => Response.json({
  error: { code, message: "Synthetic failure", retryable: true }, requestId: crypto.randomUUID(),
}, { status });
const network = vi.fn<typeof fetch>();

beforeEach(() => {
  network.mockReset();
  vi.stubGlobal("fetch", network);
  mode.setCurrentMode("connected");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  mode.setCurrentMode("connected");
});

it("extracts both kinds locally with no ranking request or verification", async () => {
  mode.setCurrentMode("device_only");
  const meds = await suggestMedications(transcript, options);
  expect(meds.place).toBe("device");
  expect(meds.suggestions).toHaveLength(2);
  for (const { form } of meds.suggestions) {
    expect(form).not.toHaveProperty("method");
    expect(form).not.toHaveProperty("attestedFields");
  }
  const follow = await suggestFollowUps(transcript, options);
  expect(follow.place).toBe("device");
  expect(follow.suggestions).toHaveLength(1);
  expect(network).not.toHaveBeenCalled();
});

it("waits for privacy initialization before choosing a route", async () => {
  vi.spyOn(mode, "pendingProcessingMode").mockImplementationOnce(async () => {
    await Promise.resolve();
    mode.setCurrentMode("device_only");
  });
  expect((await requestExtractAt(transcript, options)).place).toBe("device");
  expect(network).not.toHaveBeenCalled();
});

it.each(["PROVIDER_UNAVAILABLE", "PROVIDER_TIMEOUT"])("falls back for %s", async code => {
  network.mockResolvedValueOnce(unavailable(code));
  expect((await suggestMedications(transcript, options)).place).toBe("device");
  expect(network).toHaveBeenCalledTimes(1);
});

it.each([new TypeError("offline"), new mode.DeviceOnlyError("blocked")])("uses device rules after a failed request", async error => {
  network.mockRejectedValueOnce(error);
  expect((await suggestMedications(transcript, options)).place).toBe("device");
  expect(network).toHaveBeenCalledTimes(1);
});

it("trusts neither local evidence nor its origin", async () => {
  mode.setCurrentMode("device_only");
  const local = response();
  const med = local.candidates.find(c => c.kind === "medication");
  if (!med?.name.evidence) throw new Error("fixture lacks evidence");
  // Keep the wire format valid so the exact transcript check, not schema validation, rejects it.
  med.name.evidence.quote = "x".repeat(med.name.evidence.quote.length);
  vi.spyOn(rules, "extractLocal").mockReturnValueOnce(local);
  const result = await suggestMedications(transcript, options);
  expect(result.dropped).toBe(1);
  expect(result.suggestions).toHaveLength(1);
  expect(network).not.toHaveBeenCalled();
});

it("does not fall back on server success or invalid input", async () => {
  network.mockResolvedValueOnce(Response.json(response())).mockResolvedValueOnce(unavailable("INVALID_INPUT", 422));
  const local = vi.spyOn(rules, "extractLocal");
  expect((await requestExtractAt(transcript, options)).place).toBe("sva_server");
  await expect(requestExtractAt(transcript, options)).rejects.toBeInstanceOf(ExtractUnavailable);
  expect(local).not.toHaveBeenCalled();
});

it("respects cancellation instead of falling back", async () => {
  const controller = new AbortController();
  const local = vi.spyOn(rules, "extractLocal");
  network.mockImplementationOnce(async () => {
    controller.abort();
    throw new TypeError("cancelled");
  });
  await expect(requestExtractAt(transcript, { ...options, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
  expect(local).not.toHaveBeenCalled();
});

it("drops a device result if the profile changes before suggestion delivery", async () => {
  mode.setCurrentMode("device_only");
  const manager = new SessionManager(transcript.profileId);
  const pending = suggestMedications(transcript, { ...options, signal: manager.current().signal });
  manager.switchTo(null);
  await expect(pending).rejects.toBeInstanceOf(StaleSessionError);
  expect(network).not.toHaveBeenCalled();
});
