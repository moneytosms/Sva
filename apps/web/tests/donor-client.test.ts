import { DONOR_NOTICE_VERSION } from "@sva/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type DonorDraft, getDonor, logDonation, removeDonation, saveDonor, withdrawDonor } from "../lib/account/donor";
import { clearToken, setToken } from "../lib/account/token";

const draft: DonorDraft = {
  bloodGroup: "O+",
  district: "thrissur",
  sexAtBirth: "female",
  lastDonationDate: null,
  available: true,
  channels: ["push"],
  quietStart: null,
  quietEnd: null,
};
const profile = { ...draft, optedInAt: "2026-12-11T05:00:00.000Z", donationCount: 0 };
const donor = { profile, nextEligibleDate: null, donations: [] };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await setToken("test-token");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await clearToken();
});

describe("saveDonor", () => {
  it("sends the contract body with the consent object and notice version", async () => {
    fetchMock.mockResolvedValue(json(donor));
    const r = await saveDonor(draft, true, "ml-IN");
    expect(r.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/donor");
    expect(init.method).toBe("PUT");
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(body).toEqual({
      ...draft,
      consent: { granted: true, purpose: "donor_listing", noticeVersion: DONOR_NOTICE_VERSION, noticeLocale: "ml-IN" },
    });
    expect(body).not.toHaveProperty("phone");
    expect(body).not.toHaveProperty("firstName");
  });
  it("does not call the network without consent", async () => {
    const r = await saveDonor(draft, false, "en-IN");
    expect(r).toMatchObject({ ok: false, code: "CONSENT_REQUIRED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("does not call the network for an invalid draft", async () => {
    const r = await saveDonor({ ...draft, channels: [] }, true, "en-IN");
    expect(r).toMatchObject({ ok: false, code: "INVALID_INPUT" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("a response that fails the schema is an error, not a partial success", async () => {
    fetchMock.mockResolvedValue(json({ profile: { bloodGroup: "O+" }, donations: [] }));
    expect(await saveDonor(draft, true, "en-IN")).toMatchObject({ ok: false, code: "BAD_RESPONSE" });
  });
});

describe("other calls", () => {
  it("getDonor maps 404 to NOT_FOUND", async () => {
    const error = { code: "NOT_FOUND", message: "x", retryable: false };
    fetchMock.mockResolvedValue(json({ error, requestId: "00000000-0000-4000-8000-000000000001" }, 404));
    expect(await getDonor()).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
  it("withdrawDonor calls DELETE /api/v1/donor once", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect((await withdrawDonor()).ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/donor");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });
  it("logDonation refuses a bad date and posts a good one", async () => {
    expect(await logDonation("2026-13-40")).toMatchObject({ ok: false, code: "INVALID_INPUT" });
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValue(json({ id: "11111111-1111-4111-8111-111111111111", date: "2026-11-02" }, 201));
    expect(await logDonation("2026-11-02")).toMatchObject({ ok: true, value: { date: "2026-11-02" } });
  });
  it("removeDonation deletes by encoded id", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await removeDonation("a/b");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/donor/donations/a%2Fb");
  });
  it("an aborted signal returns ABORTED", async () => {
    const ac = new AbortController();
    fetchMock.mockImplementation(() => Promise.reject(new DOMException("x", "AbortError")));
    ac.abort();
    expect(await getDonor(ac.signal)).toMatchObject({ ok: false, code: "ABORTED" });
  });
  it("never writes localStorage", async () => {
    const ls = { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal("localStorage", ls);
    fetchMock.mockResolvedValue(json(donor));
    await saveDonor(draft, true, "en-IN");
    await getDonor();
    expect(ls.setItem).not.toHaveBeenCalled();
  });
});
