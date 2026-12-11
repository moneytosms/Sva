import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeRequest, contactInput, createRequest, getRequest, respond } from "../lib/account/blood";

const session = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("../lib/account/client", () => ({ accountFetch: session.fetch }));
const now = new Date("2026-12-11T10:00:00Z");
const id = "7dfdb9d4-90f0-4f88-8d11-541f1e5d96b0";
const input = { bloodGroup: "O+", component: "whole_blood", units: 2, hospital: "Fixture hospital", district: "ernakulam",
  neededBy: "2026-12-11T13:00:00.000Z", neverPayAcknowledged: true };

beforeEach(() => { session.fetch.mockReset(); });

describe("blood request boundaries", () => {
  it.each([
    { neverPayAcknowledged: false },
    { units: 0 },
    { units: 7 },
    { neededBy: "2026-12-11T10:30:00.000Z" },
    { neededBy: "2026-12-15T10:00:00.000Z" },
    { contactPhone: "not-a-phone" },
  ])("rejects invalid request input before reaching the network (%j)", async (patch) => {
    expect((await createRequest({ ...input, ...patch }, undefined, now)).ok).toBe(false);
    expect(session.fetch).not.toHaveBeenCalled();
  });

  it("submits exactly the request fields and uses a reviewed response schema", async () => {
    session.fetch.mockResolvedValue({ ok: false, code: "BAD_RESPONSE" });
    await expect(createRequest(input, undefined, now)).resolves.toMatchObject({ ok: false, code: "BAD_RESPONSE" });
    expect(session.fetch).toHaveBeenCalledWith("/api/v1/blood-requests", expect.objectContaining({
      safeParse: expect.any(Function),
    }), { method: "POST", body: input, signal: undefined });
    const schema = session.fetch.mock.calls[0]![1];
    expect(schema.safeParse({ id }).success).toBe(false);
  });

  it.each(["accepted", "declined"] as const)("sends the actual wire enum %s", async (response) => {
    session.fetch.mockResolvedValue({ ok: false, code: "REQUEST_EXPIRED" });
    const signal = new AbortController().signal;
    await respond(id, response, signal);
    expect(session.fetch).toHaveBeenCalledWith(`/api/v1/blood-requests/${id}/respond`, expect.anything(), {
      method: "POST", body: { response }, signal,
    });
  });

  it("rejects forged ids and does not claim the request has been fulfilled when closing", async () => {
    expect(await getRequest("../request")).toMatchObject({ code: "NOT_FOUND" });
    expect(session.fetch).not.toHaveBeenCalled();
    session.fetch.mockResolvedValue({ ok: false, code: "CONFLICT" });
    await closeRequest(id);
    expect(session.fetch).toHaveBeenCalledWith(`/api/v1/blood-requests/${id}/close`, expect.anything(), {
      method: "POST", signal: undefined,
    });
  });

  it("validates account contact separately and normalizes a local Indian mobile", () => {
    expect(contactInput("Meera", "90000 00000")).toMatchObject({ success: true, data: { phone: "+919000000000" } });
    expect(contactInput("Meera", "1234").success).toBe(false);
    expect(contactInput("", "90000 00000").success).toBe(false);
    expect(session.fetch).not.toHaveBeenCalled();
  });

  it("drops locally aborted requests before fetching", async () => {
    const signal = AbortSignal.abort();
    expect(await respond(id, "accepted", signal)).toMatchObject({ code: "ABORTED" });
    expect(session.fetch).not.toHaveBeenCalled();
  });
});
