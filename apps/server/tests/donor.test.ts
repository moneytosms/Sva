import { GetDonorResponse, type PutDonorRequest } from "@sva/contracts";
import { auditLog, bloodRequestMatches, bloodRequests, consentEvents, donationLogs, donorProfiles, user } from "@sva/db";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextEligibleDate, todayIst } from "../src/services/donor";
import { BASE_URL, createTestCtx, signInTestUser, type TestCtx } from "./helpers/auth";

describe("donor rules", () => {
  it("adds 90 days for men and 120 for women and others, date-only", () => {
    expect(nextEligibleDate("2026-01-01", "male")).toBe("2026-04-01");
    expect(nextEligibleDate("2026-01-01", "female")).toBe("2026-05-01");
    expect(nextEligibleDate("2026-01-01", "other")).toBe("2026-05-01");
    expect(nextEligibleDate(null, "male")).toBeNull();
  });

  it("reads today in Asia/Kolkata, not UTC", () => {
    expect(todayIst(new Date("2026-12-10T19:00:00Z"))).toBe("2026-12-11");
    expect(todayIst(new Date("2026-12-10T18:29:59Z"))).toBe("2026-12-10");
  });
});

const body = (o: Partial<z.infer<typeof PutDonorRequest>> = {}) => ({
  bloodGroup: "O+",
  district: "ernakulam",
  sexAtBirth: "female",
  lastDonationDate: "2026-01-01",
  available: true,
  channels: ["push"],
  quietStart: "22:00",
  quietEnd: "07:00",
  consent: { granted: true, purpose: "donor_listing", noticeVersion: "donor-2026-12-1", noticeLocale: "en-IN" },
  ...o,
});

describe.skipIf(!BASE_URL)("donor circle api", () => {
  let t: TestCtx;
  const tok: Record<string, string> = {};
  const uid: Record<string, string> = {};

  const call = (method: string, path: string, who?: string, payload?: unknown) =>
    t.app.request(`/api/v1${path}`, {
      method,
      headers: { ...(who ? { authorization: `Bearer ${tok[who]}` } : {}), "content-type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
  const counts = async (who: string) => ({
    profiles: (await t.db.select().from(donorProfiles).where(eq(donorProfiles.userId, uid[who]!))).length,
    logs: (await t.db.select().from(donationLogs).where(eq(donationLogs.userId, uid[who]!))).length,
    consent: await t.db.select().from(consentEvents).where(eq(consentEvents.userId, uid[who]!)),
  });

  beforeAll(async () => {
    t = await createTestCtx({ adminEmails: "admin-donor@example.test" });
    for (const w of ["a", "b", "admin", "c", "d"]) {
      const email = `${w}-donor@example.test`;
      tok[w] = await signInTestUser(t, email);
      const [u] = await t.db.select().from(user).where(eq(user.email, email));
      uid[w] = u!.id;
    }
  });
  afterAll(() => t?.close());

  it("requires sign-in", async () => {
    expect((await call("GET", "/donor")).status).toBe(401);
    expect((await call("PUT", "/donor", undefined, body())).status).toBe(401);
  });

  it("missing or false consent is CONSENT_REQUIRED and writes nothing", async () => {
    for (const consent of [undefined, { ...body().consent, granted: false }, { ...body().consent, purpose: "other" }]) {
      const r = await call("PUT", "/donor", "a", { ...body(), consent });
      expect(r.status).toBe(403);
      expect(((await r.json()) as { error: { code: string } }).error.code).toBe("CONSENT_REQUIRED");
    }
    expect(await counts("a")).toMatchObject({ profiles: 0, logs: 0, consent: [] });
    expect((await call("GET", "/donor", "a")).status).toBe(404);
  });

  it("rejects GPS, address, phone or any unknown key", async () => {
    for (const extra of [{ lat: 9.9, lng: 76.2 }, { address: "12 Synthetic Road" }, { phone: "+919000003210" }, { firstName: "Asha" }]) {
      expect((await call("PUT", "/donor", "a", { ...body(), ...extra })).status).toBe(400);
    }
    expect((await call("PUT", "/donor", "a", body({ district: "mumbai" as never }))).status).toBe(400);
    expect((await call("PUT", "/donor", "a", body({ lastDonationDate: "2999-01-01" }))).status).toBe(400);
    expect((await counts("a")).profiles).toBe(0);
  });

  it("PUT creates, a second PUT replaces without a second consent event", async () => {
    const r = await call("PUT", "/donor", "a", body());
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    const g = GetDonorResponse.parse(await r.json());
    expect(g).toMatchObject({ nextEligibleDate: "2026-05-01", donations: [], profile: { bloodGroup: "O+", donationCount: 0, quietStart: "22:00" } });

    const r2 = await call("PUT", "/donor", "a", body({ bloodGroup: "A-", sexAtBirth: "male", quietStart: null, quietEnd: null }));
    expect(r2.status).toBe(200);
    const g2 = GetDonorResponse.parse(await (await call("GET", "/donor", "a")).json());
    expect(g2).toMatchObject({ nextEligibleDate: "2026-04-01", profile: { bloodGroup: "A-", quietStart: null } });
    const c = await counts("a");
    expect(c.profiles).toBe(1);
    expect(c.consent.map((e) => [e.purpose, e.action])).toEqual([["donor_listing", "granted"]]);
  });

  it("logs a donation once per date, raises the last donation date, and removes entries", async () => {
    const first = await call("POST", "/donor/donations", "a", { date: "2026-06-01" });
    expect(first.status).toBe(201);
    const e = (await first.json()) as { id: string; date: string };
    const again = await call("POST", "/donor/donations", "a", { date: "2026-06-01" });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(e);
    expect((await counts("a")).logs).toBe(1);

    await call("POST", "/donor/donations", "a", { date: "2026-03-01" });
    const g = GetDonorResponse.parse(await (await call("GET", "/donor", "a")).json());
    expect(g.profile.lastDonationDate).toBe("2026-06-01");
    expect(g.profile.donationCount).toBe(2);
    expect(g.donations.map((d) => d.date)).toEqual(["2026-06-01", "2026-03-01"]);

    expect((await call("POST", "/donor/donations", "a", { date: "2999-01-01" })).status).toBe(400);
    expect((await call("POST", "/donor/donations", "a", { date: "2026-06-01", extra: 1 })).status).toBe(400);
    expect((await call("POST", "/donor/donations", "b", { date: "2026-06-01" })).status).toBe(404);

    expect((await call("DELETE", `/donor/donations/${e.id}`, "b")).status).toBe(404);
    expect((await counts("a")).logs).toBe(2);
    expect((await call("DELETE", `/donor/donations/${e.id}`, "a")).status).toBe(204);
    expect((await counts("a")).logs).toBe(1);
  });

  it("user B never sees or changes user A's profile; admins get nothing extra", async () => {
    expect((await call("GET", "/donor", "b")).status).toBe(404);
    expect((await call("PUT", "/donor", "b", body({ bloodGroup: "B+" }))).status).toBe(200);
    expect(GetDonorResponse.parse(await (await call("GET", "/donor", "a")).json()).profile.bloodGroup).toBe("A-");
    for (const [m, p, b] of [["GET", "/donor"], ["PUT", "/donor", body()], ["POST", "/donor/donations", { date: "2026-06-01" }], ["DELETE", "/donor"]] as const) {
      const r = await call(m, p, "admin", b);
      expect(r.status).toBe(403);
    }
    expect((await t.db.select().from(donorProfiles).where(eq(donorProfiles.userId, uid.admin!))).length).toBe(0);
  });

  it("writes audit rows without content, and logs carry no donor values", async () => {
    const rows = await t.db.select().from(auditLog).where(eq(auditLog.actorUserId, uid.a!));
    const donor = rows.filter((r) => r.action.startsWith("donor."));
    expect(donor.map((r) => r.action)).toEqual(expect.arrayContaining(["donor.put", "donor.log", "donor.unlog"]));
    for (const r of donor) {
      expect(r.requestId).toBeTruthy();
      expect(r.meta).toEqual({});
    }
    const dump = JSON.stringify(donor);
    for (const v of ["A-", "ernakulam", "2026-06-01", "2026-03-01"]) expect(dump).not.toContain(v);

    await call("PUT", "/donor", "c", { ...body(), bloodGroup: "AB-", district: "kasaragod" });
    const logs = t.logs.join("\n");
    expect(logs).not.toContain("AB-");
    expect(logs).not.toContain("kasaragod");
    expect(logs).not.toContain("22:00");
    // Phone is not accepted at all, but a synthetic one in a rejected body must not be logged either.
    await call("PUT", "/donor", "c", { ...body(), phone: "+919000003210" });
    expect(t.logs.join("\n")).not.toContain("9000003210");
  });

  it("withdraw deletes profile, log and this donor's matches in one go, and appends a withdrawn event", async () => {
    await call("PUT", "/donor", "d", body());
    await call("POST", "/donor/donations", "d", { date: "2026-02-01" });
    const [req] = await t.db
      .insert(bloodRequests)
      .values({ requesterUserId: uid.a!, bloodGroup: "O+", component: "whole_blood", units: 1, hospital: "Synthetic Hospital", districtCode: "ernakulam", neededBy: new Date(Date.now() + 864e5), expiresAt: new Date(Date.now() + 864e5) })
      .returning({ id: bloodRequests.id });
    await t.db.insert(bloodRequestMatches).values([{ requestId: req!.id, donorUserId: uid.d! }, { requestId: req!.id, donorUserId: uid.b! }]);
    const matches = async (w: string) => (await t.db.select().from(bloodRequestMatches).where(eq(bloodRequestMatches.donorUserId, uid[w]!))).length;
    expect(await matches("d")).toBe(1);

    expect((await call("DELETE", "/donor", "d")).status).toBe(204);
    const c = await counts("d");
    expect(c).toMatchObject({ profiles: 0, logs: 0 });
    expect(await matches("d")).toBe(0);
    expect(await matches("b")).toBe(1);
    expect(c.consent.map((e) => e.action).sort()).toEqual(["granted", "withdrawn"]);
    expect((await call("GET", "/donor", "d")).status).toBe(404);
    expect((await call("DELETE", "/donor", "d")).status).toBe(404);
    const w = (await t.db.select().from(auditLog).where(eq(auditLog.actorUserId, uid.d!))).filter((r) => r.action === "donor.withdraw");
    expect(w).toHaveLength(1);
    expect(w[0]!.meta).toEqual({});
  });

  it("re-joining after a withdraw records a new granted event", async () => {
    expect((await call("PUT", "/donor", "d", body())).status).toBe(200);
    expect((await counts("d")).consent.map((e) => e.action).sort()).toEqual(["granted", "granted", "withdrawn"]);
  });

  it("account deletion erases donor data", async () => {
    expect((await call("DELETE", "/me", "d")).status).toBe(200);
    expect(await counts("d")).toMatchObject({ profiles: 0, logs: 0 });
  });

  it("rate limits at 30 requests per minute per account", async () => {
    const t2 = await createTestCtx();
    try {
      const token = await signInTestUser(t2, "limit-donor@example.test");
      const hit = () => t2.app.request("/api/v1/donor", { headers: { authorization: `Bearer ${token}` } });
      for (let i = 0; i < 30; i++) expect((await hit()).status).toBe(404);
      const r = await hit();
      expect(r.status).toBe(429);
      expect(r.headers.get("retry-after")).toBeTruthy();
    } finally {
      await t2.close();
    }
  });
});

