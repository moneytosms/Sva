import { BloodRequestDetailResponse, BloodRequestListResponse, BloodRequestSummary, type CreateBloodRequest } from "@sva/contracts";
import { auditLog, bloodRequestMatches, bloodRequests, consentEvents, donorProfiles, notificationOutbox, pushSubscriptions, user } from "@sva/db";
import { and, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthUser } from "../src/auth/middleware";
import { inQuietHours, runBloodMatchTick, selectDonors, type Candidate } from "../src/jobs/bloodMatch";
import { renderTemplate, TEMPLATES } from "../src/notify/templates/index";
import { LOCALES } from "../src/notify/types";
import { close, createRequest, eraseRequesterData, listForDonor, respond, viewFor } from "../src/services/blood";
import { withdrawDonor } from "../src/services/donor";
import { eraseAccount } from "../src/services/erasure";
import { BASE_URL, createTestCtx, createTestUser, signInTestUser, type TestCtx } from "./helpers/auth";

const NOW = new Date("2026-12-11T06:30:00Z"); // 12:00 in Asia/Kolkata
const MIN = 60_000;
const HOUR = 60 * MIN;
const PHONE = /\+91[6-9][0-9]{9}/;

const cand = (o: Partial<Candidate> = {}): Candidate => ({
  userId: "u1", bloodGroup: "O+", sex: "male", lastDonationDate: null, quietStart: null, quietEnd: null, channels: ["push"], last24h: 0, last7d: 0, ...o,
});
const pick = (c: Candidate[], req = { bloodGroup: "O+", component: "whole_blood" }, now = NOW) => selectDonors(req, c, now, 10).map((x) => x.userId);

describe("matching rules (pure)", () => {
  it("quiet hours: same-day range, wrap past midnight, boundaries, none", () => {
    const at = (iso: string) => new Date(iso);
    // 12:00 IST
    expect(inQuietHours("11:00", "13:00", NOW)).toBe(true);
    expect(inQuietHours("13:00", "14:00", NOW)).toBe(false);
    expect(inQuietHours("12:00", "13:00", NOW)).toBe(true); // start inclusive
    expect(inQuietHours("11:00", "12:00", NOW)).toBe(false); // end exclusive
    // 22:00 to 06:00 wraps
    expect(inQuietHours("22:00:00", "06:00:00", at("2026-12-11T16:30:00Z"))).toBe(true); // 22:00 IST
    expect(inQuietHours("22:00", "06:00", at("2026-12-11T16:29:00Z"))).toBe(false); // 21:59 IST
    expect(inQuietHours("22:00", "06:00", at("2026-12-11T20:00:00Z"))).toBe(true); // 01:30 IST
    expect(inQuietHours("22:00", "06:00", at("2026-12-10T23:59:00Z"))).toBe(true); // 05:29 IST
    expect(inQuietHours("22:00", "06:00", at("2026-12-11T00:30:00Z"))).toBe(false); // 06:00 IST
    expect(inQuietHours(null, null, NOW)).toBe(false);
  });

  it("compatibility: only groups the table allows", () => {
    expect(pick([cand({ userId: "a", bloodGroup: "O+" }), cand({ userId: "b", bloodGroup: "A+" })])).toEqual(["a"]);
    expect(pick([cand({ userId: "o-", bloodGroup: "O-" }), cand({ userId: "o+", bloodGroup: "O+" })], { bloodGroup: "A+", component: "red_cells" })).toEqual(["o+", "o-"]);
  });

  it("cooldown: 90 days men, 120 days women, boundary day passes, null passes", () => {
    // today 2026-12-11: 90 days back is 2026-09-12
    expect(pick([cand({ sex: "male", lastDonationDate: "2026-09-12" })])).toEqual(["u1"]);
    expect(pick([cand({ sex: "male", lastDonationDate: "2026-09-13" })])).toEqual([]);
    // 120 days back is 2026-08-13
    expect(pick([cand({ sex: "female", lastDonationDate: "2026-08-13" })])).toEqual(["u1"]);
    expect(pick([cand({ sex: "female", lastDonationDate: "2026-08-14" })])).toEqual([]);
    expect(pick([cand({ sex: "other", lastDonationDate: "2026-08-14" })])).toEqual([]);
    expect(pick([cand({ sex: "female", lastDonationDate: null })])).toEqual(["u1"]);
  });

  it("quiet hours and the 3 per 24 h cap exclude; no linked channel does not (in-app only, #446)", () => {
    expect(pick([cand({ quietStart: "11:00", quietEnd: "13:00" })])).toEqual([]);
    expect(pick([cand({ quietStart: "22:00", quietEnd: "06:00" })])).toEqual(["u1"]);
    expect(pick([cand({ channels: [] })])).toEqual(["u1"]);
    expect(pick([cand({ channels: [], quietStart: "11:00", quietEnd: "13:00" })])).toEqual([]);
    expect(pick([cand({ channels: [], last24h: 3 })])).toEqual([]);
    expect(pick([cand({ last24h: 3 })])).toEqual([]);
    expect(pick([cand({ last24h: 2 })])).toEqual(["u1"]);
  });

  it("order: within a group rank, donors who can get an alert come first (#446)", () => {
    const cs = [
      cand({ userId: "a", channels: [], last7d: 0 }),
      cand({ userId: "b", channels: ["telegram"], last7d: 5 }),
      cand({ userId: "m", bloodGroup: "O-", channels: ["push"], last7d: 0 }),
    ];
    expect(pick(cs)).toEqual(["b", "a", "m"]);
    expect(selectDonors({ bloodGroup: "O+", component: "whole_blood" }, cs, NOW, 1).map((x) => x.userId)).toEqual(["b"]);
  });

  it("order: exact group, then narrower, then fewest in 7 days, then id; deterministic", () => {
    const cs = [
      cand({ userId: "z", bloodGroup: "O+", last7d: 0 }),
      cand({ userId: "b", bloodGroup: "O+", last7d: 1 }),
      cand({ userId: "a", bloodGroup: "O+", last7d: 1 }),
      cand({ userId: "m", bloodGroup: "O-", last7d: 0 }),
    ];
    const want = ["z", "a", "b", "m"];
    expect(pick(cs, { bloodGroup: "O+", component: "whole_blood" })).toEqual(want);
    expect(pick([...cs].reverse(), { bloodGroup: "O+", component: "whole_blood" })).toEqual(want);
    expect(selectDonors({ bloodGroup: "O+", component: "whole_blood" }, cs, NOW, 2).map((x) => x.userId)).toEqual(["z", "a"]);
  });
});

describe("blood_request template", () => {
  it("renders in all locales with only group, component, units, district and a link; no payment words", () => {
    const vars = { group: "O+", component: "red cells", units: 2, district: "ernakulam", requestId: "11111111-1111-4111-8111-111111111111" };
    for (const loc of LOCALES) {
      const e = TEMPLATES[loc].blood_request;
      const r = renderTemplate("blood_request", loc, vars);
      expect(`${r.title} ${r.body}`).not.toMatch(/[{}]/);
      expect(r.body).toContain("/blood/respond?id=11111111-1111-4111-8111-111111111111");
      expect(`${e.title} ${e.text}`).not.toMatch(/\b(payment|reward|discount|incentive|gift|voucher|cash|compensation|money|price|paid)\b/i);
      expect(e.text).not.toMatch(/\{(hospital|name|phone)\}/);
      if (loc !== "en") expect(e.reviewed).toBe(false);
    }
    expect(TEMPLATES.en.blood_request.text).toMatch(/never pay for blood/i);
  });
});

describe.skipIf(!BASE_URL)("blood request matching and contact reveal", () => {
  let t: TestCtx;
  let seq = 0;

  const actor = (u: AuthUser) => ({ user: u, requestId: null, ipHash: null });
  const run = <T>(fn: (tx: Parameters<Parameters<typeof t.db.transaction>[0]>[0]) => Promise<T>) => t.db.transaction(fn);

  async function mkUser(name = "Asha Nair", phone: string | null = null): Promise<AuthUser> {
    const id = await createTestUser(t.db);
    seq += 1;
    const p = phone === null && name !== "NOPHONE" ? `+919000${String(seq).padStart(6, "0")}` : phone;
    await t.db.update(user).set({ name: name === "NOPHONE" ? "Test" : name, phone: name === "NOPHONE" ? null : p }).where(eq(user.id, id));
    return { id, email: `${id}@example.test`, name, role: "user", locale: null, timezone: null };
  }

  async function mkDonor(
    district: string,
    o: { group?: string; sex?: string; last?: string | null; available?: boolean; flags?: string[]; link?: boolean; quiet?: [string, string]; withdrawn?: boolean; name?: string; user?: AuthUser } = {},
  ): Promise<AuthUser> {
    const u = o.user ?? (await mkUser(o.name ?? "Donor One"));
    const [c] = await t.db
      .insert(consentEvents)
      .values({ userId: u.id, purpose: "donor_listing", action: "granted", noticeVersion: "donor-2026-12-1", noticeLocale: "en-IN", noticeHash: Buffer.from("x"), channel: "web", recordedAt: NOW })
      .returning({ id: consentEvents.id });
    await t.db.insert(donorProfiles).values({
      userId: u.id,
      bloodGroup: o.group ?? "O+",
      districtCode: district,
      sexAtBirth: o.sex ?? "male",
      lastDonationDate: o.last ?? null,
      available: o.available ?? true,
      channels: o.flags ?? ["push"],
      quietStart: o.quiet?.[0] ?? null,
      quietEnd: o.quiet?.[1] ?? null,
      consentEventId: c!.id,
      withdrawnAt: o.withdrawn ? NOW : null,
    });
    if (o.link !== false) {
      await t.db.insert(pushSubscriptions).values({ userId: u.id, endpoint: `https://push.example.test/${u.id}`, p256dh: "k", auth: "a", platform: "android" });
    }
    return u;
  }

  const body = (o: Partial<z.infer<typeof CreateBloodRequest>> = {}): z.infer<typeof CreateBloodRequest> => ({
    bloodGroup: "O+",
    component: "whole_blood",
    units: 2,
    hospital: "Synthetic General Hospital",
    district: "ernakulam",
    neededBy: new Date(NOW.getTime() + 10 * HOUR).toISOString(),
    neverPayAcknowledged: true,
    ...o,
  });
  const create = (u: AuthUser, o: Partial<z.infer<typeof CreateBloodRequest>> = {}, now = NOW) => run((tx) => createRequest(tx, actor(u), body(o), now));
  const matches = (id: string) => t.db.select().from(bloodRequestMatches).where(eq(bloodRequestMatches.requestId, id));
  const outbox = (id: string) => t.db.select().from(notificationOutbox).where(and(eq(notificationOutbox.template, "blood_request"))).then((r) => r.filter((x) => (x.params as { requestId: string }).requestId === id));
  const tick = (now: Date) => runBloodMatchTick(t.db, now);
  const audits = (action: string) => t.db.select().from(auditLog).where(eq(auditLog.action, action));

  beforeAll(async () => {
    t = await createTestCtx({ adminEmails: "admin-blood@example.test" });
  });
  afterAll(() => t?.close());

  describe("creating", () => {
    it("expires at min(24 h, neededBy) and validates the needed-by window", async () => {
      const u = await mkUser();
      const a = await create(u, { neededBy: new Date(NOW.getTime() + 2 * HOUR).toISOString() });
      expect(a.expiresAt).toBe(new Date(NOW.getTime() + 2 * HOUR).toISOString());
      const b = await create(u, { neededBy: new Date(NOW.getTime() + 30 * HOUR).toISOString() });
      expect(b.expiresAt).toBe(new Date(NOW.getTime() + 24 * HOUR).toISOString());
      const v = await mkUser();
      for (const hours of [0.5, 73]) {
        await expect(create(v, { neededBy: new Date(NOW.getTime() + hours * HOUR).toISOString() })).rejects.toMatchObject({ code: "INVALID_INPUT" });
      }
      await expect(create(v, { neededBy: new Date(NOW.getTime() + 72 * HOUR).toISOString() })).resolves.toBeDefined();
    });

    it("needs a phone on the account for the later reveal", async () => {
      const u = await mkUser("NOPHONE");
      await expect(create(u)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    });

    it("rate limit: 4th in 24 h is RATE_LIMITED, 3rd simultaneous open is CONFLICT", async () => {
      const u = await mkUser();
      const r1 = await create(u);
      await create(u);
      await expect(create(u)).rejects.toMatchObject({ code: "CONFLICT" });
      await run((tx) => close(tx, actor(u), r1.id, false, NOW));
      await create(u);
      await expect(create(u, {}, new Date(NOW.getTime() + HOUR))).rejects.toMatchObject({ code: "RATE_LIMITED" });
      // 24 h after the first, the window has moved on (the other two have expired by now too).
      await tick(new Date(NOW.getTime() + 25 * HOUR));
      await expect(create(u, { neededBy: new Date(NOW.getTime() + 30 * HOUR).toISOString() }, new Date(NOW.getTime() + 25 * HOUR))).resolves.toBeDefined();
    });

    it("audits create with ids and counts only", async () => {
      const u = await mkUser();
      const r = await create(u);
      const rows = (await audits("blood_request.create")).filter((x) => x.resourceId === r.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.meta).toEqual({ units: 2 });
    });
  });

  describe("selection against the database", () => {
    it("selects only donors that pass every rule", async () => {
      const d = "idukki";
      const requester = await mkUser();
      const good = await mkDonor(d, { group: "A+" });
      const good2 = await mkDonor(d, { group: "A-" });
      const bad = {
        incompatible: await mkDonor(d, { group: "B+" }),
        withdrawn: await mkDonor(d, { group: "A+", withdrawn: true }),
        unavailable: await mkDonor(d, { group: "A+", available: false }),
        elsewhere: await mkDonor("palakkad", { group: "A+" }),
        cooldown: await mkDonor(d, { group: "A+", sex: "male", last: "2026-10-15" }),
        quiet: await mkDonor(d, { group: "A+", quiet: ["11:00", "13:00"] }),
        flagNotLinked: await mkDonor(d, { group: "A+", flags: ["telegram"] }), // in-app only, see below
        noLink: await mkDonor(d, { group: "A+", link: false }), // in-app only, see below
        self: await mkDonor(d, { group: "A+", user: requester }),
        capped: await mkDonor(d, { group: "A+" }),
        erased: await mkDonor(d, { group: "A+" }),
        banned: await mkDonor(d, { group: "A+" }),
      };
      await t.db.update(user).set({ deletedAt: NOW }).where(eq(user.id, bad.erased.id));
      await t.db.update(user).set({ banned: true }).where(eq(user.id, bad.banned.id));
      // Three notifications in the last 24 hours on other requests.
      const filler = await mkUser();
      for (let i = 0; i < 3; i++) {
        const [fr] = await t.db
          .insert(bloodRequests)
          .values({ requesterUserId: filler.id, bloodGroup: "A+", component: "whole_blood", units: 1, hospital: "Synthetic", districtCode: "kollam", neededBy: NOW, status: "closed", expiresAt: NOW })
          .returning({ id: bloodRequests.id });
        await t.db.insert(bloodRequestMatches).values({ requestId: fr!.id, donorUserId: bad.capped.id, status: "expired", notifiedAt: new Date(NOW.getTime() - HOUR) });
      }
      const r = await create(requester, { bloodGroup: "A+", district: d, units: 4 });
      const res = await tick(NOW);
      expect(res.notified).toBe(4);
      // Donors with no linked channel are matched for the in-app list but get no alert (#446).
      expect((await matches(r.id)).map((m) => m.donorUserId).sort()).toEqual([good.id, good2.id, bad.flagNotLinked.id, bad.noLink.id].sort());
      expect((await outbox(r.id)).map((o) => o.recipientUserId).sort()).toEqual([good.id, good2.id].sort());
      expect((await audits("blood_request.match")).find((x) => x.resourceId === r.id)?.meta).toEqual({ count: 4, batch: 1 });
    });

    it("a donor with no linked channel sees the match in the app and gets no alert (#446)", async () => {
      const requester = await mkUser();
      const district = "kasaragod";
      const donor = await mkDonor(district, { link: false });
      const r = await create(requester, { district });
      expect((await tick(NOW)).notified).toBe(1);
      expect(await outbox(r.id)).toEqual([]);
      const listed = BloodRequestListResponse.parse(await run((tx) => listForDonor(tx, actor(donor), NOW)));
      expect(listed.requests.map((x) => x.id)).toEqual([r.id]);
      // Contact stays hidden until the donor accepts, exactly as after an alert.
      expect(JSON.stringify(listed)).not.toMatch(PHONE);
      // Leave Kasaragod clean for the later cases that use it.
      await run((tx) => close(tx, actor(requester), r.id, false, NOW));
      await t.db.update(donorProfiles).set({ withdrawnAt: NOW }).where(eq(donorProfiles.userId, donor.id));
    });

    it("a donor skipped for quiet hours is picked up by a later tick while the request is open", async () => {
      const requester = await mkUser();
      // The HTTP cases use Wayanad in the same database and run at the current time.
      const district = "thiruvananthapuram";
      const night = await mkDonor(district, { quiet: ["22:00", "06:00"] });
      const start = new Date("2026-12-11T17:00:00Z"); // 22:30 IST
      const r = await create(requester, { district, neededBy: new Date(start.getTime() + 20 * HOUR).toISOString() }, start);
      expect((await tick(start)).notified).toBe(0);
      expect((await tick(new Date(start.getTime() + 8 * HOUR))).notified).toBe(1); // 06:30 IST
      expect((await matches(r.id))[0]!.donorUserId).toBe(night.id);
    });
  });

  describe("batches and idempotency", () => {
    it("10, then 10 more every 15 minutes; a second run enqueues nothing new", async () => {
      const requester = await mkUser();
      for (let i = 0; i < 12; i++) await mkDonor("kollam");
      const r = await create(requester, { district: "kollam", units: 6 });
      expect((await tick(NOW)).notified).toBe(10);
      expect((await tick(NOW)).notified).toBe(0);
      expect(await outbox(r.id)).toHaveLength(10);
      expect((await tick(new Date(NOW.getTime() + 14 * MIN))).notified).toBe(0);
      const at15 = new Date(NOW.getTime() + 15 * MIN);
      expect((await tick(at15)).notified).toBe(2);
      expect((await tick(at15)).notified).toBe(0);
      expect(await outbox(r.id)).toHaveLength(12);
      const ms = await matches(r.id);
      expect(ms.filter((m) => m.batch === 1)).toHaveLength(10);
      expect(ms.filter((m) => m.batch === 2)).toHaveLength(2);
      for (const o of await outbox(r.id)) expect(o.dedupeKey).toBe(`blood:${r.id}:${o.recipientUserId}`);
      expect((await t.db.select().from(bloodRequests).where(eq(bloodRequests.id, r.id)))[0]!.notifiedCount).toBe(12);
    });

    it("stops at 50 donors", async () => {
      const requester = await mkUser();
      for (let i = 0; i < 60; i++) await mkDonor("thrissur");
      const r = await create(requester, { district: "thrissur", units: 6 });
      const sizes: number[] = [];
      for (let i = 0; i < 7; i++) sizes.push((await tick(new Date(NOW.getTime() + i * 15 * MIN))).notified);
      expect(sizes).toEqual([10, 10, 10, 10, 10, 0, 0]);
      expect(await matches(r.id)).toHaveLength(50);
    });

    it("stops when accepted donors cover the units, and when closed", async () => {
      const requester = await mkUser();
      const donors: AuthUser[] = [];
      for (let i = 0; i < 25; i++) donors.push(await mkDonor("kannur"));
      const r = await create(requester, { district: "kannur", units: 1 });
      await tick(NOW);
      const first = (await matches(r.id))[0]!;
      const who = donors.find((x) => x.id === first.donorUserId)!;
      await run((tx) => respond(tx, actor(who), r.id, "accepted", NOW));
      expect((await tick(new Date(NOW.getTime() + 15 * MIN))).notified).toBe(0);
      expect(await matches(r.id)).toHaveLength(10);

      const r2 = await create(requester, { district: "kannur", units: 3 });
      await tick(NOW);
      await run((tx) => close(tx, actor(requester), r2.id, false, NOW));
      expect((await tick(new Date(NOW.getTime() + 15 * MIN))).notified).toBe(0);
    });
  });

  describe("respond, close, expiry", () => {
    it("respond is idempotent, decline can become accept, accept re-checks the donor", async () => {
      const requester = await mkUser();
      const donor = await mkDonor("kottayam");
      const r = await create(requester, { district: "kottayam" });
      await tick(NOW);
      await run((tx) => respond(tx, actor(donor), r.id, "declined", NOW));
      const again = await run((tx) => respond(tx, actor(donor), r.id, "declined", NOW));
      expect(again).toMatchObject({ myResponse: "declined", contact: null });
      expect(await audits("blood_request.respond").then((a) => a.filter((x) => x.resourceId === r.id))).toHaveLength(1);

      await t.db.update(donorProfiles).set({ available: false }).where(eq(donorProfiles.userId, donor.id));
      await expect(run((tx) => respond(tx, actor(donor), r.id, "accepted", NOW))).rejects.toMatchObject({ code: "CONFLICT" });
      await t.db.update(donorProfiles).set({ available: true, lastDonationDate: "2026-11-30" }).where(eq(donorProfiles.userId, donor.id));
      await expect(run((tx) => respond(tx, actor(donor), r.id, "accepted", NOW))).rejects.toMatchObject({ code: "CONFLICT" });
      await t.db.update(donorProfiles).set({ lastDonationDate: null }).where(eq(donorProfiles.userId, donor.id));
      const ok = await run((tx) => respond(tx, actor(donor), r.id, "accepted", NOW));
      expect(ok).toMatchObject({ myResponse: "accepted", contact: { name: "Asha", phone: expect.stringMatching(PHONE) } });
    });

    it("expiry: tick marks expired, respond returns REQUEST_EXPIRED even before the tick", async () => {
      const requester = await mkUser();
      const donor = await mkDonor("alappuzha");
      const r = await create(requester, { district: "alappuzha", neededBy: new Date(NOW.getTime() + 3 * HOUR).toISOString() });
      await tick(NOW);
      const after = new Date(NOW.getTime() + 3 * HOUR);
      await expect(run((tx) => respond(tx, actor(donor), r.id, "accepted", after))).rejects.toMatchObject({ code: "REQUEST_EXPIRED" });
      expect((await run((tx) => viewFor(tx, actor(requester), r.id, after))).status).toBe("expired");
      expect((await tick(after)).expired).toBeGreaterThanOrEqual(1);
      expect((await t.db.select().from(bloodRequests).where(eq(bloodRequests.id, r.id)))[0]!.status).toBe("expired");
      expect((await matches(r.id))[0]!.status).toBe("expired");
      expect((await audits("blood_request.expire")).filter((x) => x.resourceId === r.id)).toHaveLength(1);
      expect((await tick(after)).expired).toBe(0);
      await expect(run((tx) => respond(tx, actor(donor), r.id, "accepted", after))).rejects.toMatchObject({ code: "REQUEST_EXPIRED" });
    });

    it("close is requester only, idempotent, and a closed request cannot be answered", async () => {
      const requester = await mkUser();
      const donor = await mkDonor("pathanamthitta");
      const r = await create(requester, { district: "pathanamthitta" });
      await tick(NOW);
      await expect(run((tx) => close(tx, actor(donor), r.id, false, NOW))).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(await run((tx) => close(tx, actor(requester), r.id, false, NOW))).toEqual({ id: r.id, status: "closed" });
      expect(await run((tx) => close(tx, actor(requester), r.id, true, NOW))).toEqual({ id: r.id, status: "closed" });
      expect((await audits("blood_request.close")).filter((x) => x.resourceId === r.id)).toHaveLength(1);
      await expect(run((tx) => respond(tx, actor(donor), r.id, "accepted", NOW))).rejects.toMatchObject({ code: "REQUEST_EXPIRED" });
      const pending = (await outbox(r.id)).filter((o) => o.status === "pending");
      expect(pending).toHaveLength(0);
    });
  });

  describe("erasure", () => {
    it("a donor withdrawing mid-request shrinks counts and the request keeps working", async () => {
      const requester = await mkUser();
      const d1 = await mkDonor("kasaragod");
      const d2 = await mkDonor("kasaragod");
      const r = await create(requester, { district: "kasaragod" });
      await tick(NOW);
      await run((tx) => respond(tx, actor(d1), r.id, "accepted", NOW));
      await run((tx) => withdrawDonor(tx, actor(d1), NOW));
      const v = await run((tx) => viewFor(tx, actor(requester), r.id, NOW));
      expect(v).toMatchObject({ counts: { notified: 1, accepted: 0, declined: 0 }, acceptedDonors: [], status: "open" });
      await expect(run((tx) => viewFor(tx, actor(d1), r.id, NOW))).rejects.toMatchObject({ code: "NOT_FOUND" });
      await run((tx) => respond(tx, actor(d2), r.id, "accepted", NOW));
    });

    it("erasing a requester removes requests and matches and cancels waiting notifications", async () => {
      const requester = await mkUser();
      await mkDonor("kozhikode");
      const r = await create(requester, { district: "kozhikode" });
      await tick(NOW);
      expect((await outbox(r.id)).filter((o) => o.status === "pending")).toHaveLength(1);
      await run((tx) => eraseRequesterData(tx, requester.id));
      expect(await matches(r.id)).toHaveLength(0);
      expect(await t.db.select().from(bloodRequests).where(eq(bloodRequests.id, r.id))).toHaveLength(0);
      expect((await outbox(r.id)).filter((o) => o.status === "pending")).toHaveLength(0);
    });

    it("account erasure goes through the same path", async () => {
      const requester = await mkUser();
      const donor = await mkDonor("malappuram");
      const r = await create(requester, { district: "malappuram" });
      await tick(NOW);
      await run((tx) => eraseAccount(tx, requester.id));
      expect(await matches(r.id)).toHaveLength(0);
      await expect(run((tx) => viewFor(tx, actor(donor), r.id, NOW))).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("http: contact reveal and access", () => {
    const tok: Record<string, string> = {};
    const uid: Record<string, string> = {};
    const phones: Record<string, string> = {};
    const call = async (method: string, path: string, who?: string, payload?: unknown) =>
      t.app.request(`/api/v1${path}`, {
        method,
        headers: { ...(who ? { authorization: `Bearer ${tok[who]}` } : {}), "content-type": "application/json" },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
    const hbody = () => ({
      bloodGroup: "O+",
      component: "whole_blood",
      units: 2,
      hospital: "Synthetic Hospital Ward 4",
      district: "wayanad",
      neededBy: new Date(Date.now() + 10 * HOUR).toISOString(),
      neverPayAcknowledged: true,
    });
    let rid = "";

    beforeAll(async () => {
      for (const [i, w] of ["req", "d1", "d2", "stranger", "admin"].entries()) {
        const email = `${w}-blood@example.test`;
        tok[w] = await signInTestUser(t, email);
        const [u] = await t.db.select().from(user).where(eq(user.email, email));
        uid[w] = u!.id;
        phones[w] = `+91900000010${i}`;
        await t.db.update(user).set({ name: `${w.toUpperCase()} Person Surname`, phone: phones[w] }).where(eq(user.id, u!.id));
      }
      const mk = (w: string) => ({ id: uid[w]!, email: "x@example.test", name: null, role: "user" as const, locale: null, timezone: null });
      await mkDonor("wayanad", { user: mk("d1") });
      await mkDonor("wayanad", { user: mk("d2") });
    });

    it("requires sign-in and refuses admins, unknown keys and a false notice", async () => {
      expect((await call("POST", "/blood-requests", undefined, hbody())).status).toBe(401);
      expect((await call("GET", "/blood-requests")).status).toBe(401);
      expect((await call("GET", "/donor/requests")).status).toBe(401);
      expect((await call("POST", "/blood-requests", "admin", hbody())).status).toBe(403);
      for (const extra of [{ contactPhone: "+919000000099" }, { contactName: "Asha" }, { patientName: "X" }]) {
        expect((await call("POST", "/blood-requests", "req", { ...hbody(), ...extra })).status).toBe(400);
      }
      expect((await call("POST", "/blood-requests", "req", { ...hbody(), neverPayAcknowledged: false })).status).toBe(400);
      expect((await t.db.select().from(bloodRequests).where(eq(bloodRequests.requesterUserId, uid.req!))).length).toBe(0);
    });

    it("no phone anywhere before accept: responses, outbox, audit, logs", async () => {
      const c = await call("POST", "/blood-requests", "req", hbody());
      expect(c.status).toBe(201);
      expect(c.headers.get("cache-control")).toContain("no-store");
      const created = BloodRequestSummary.parse(await c.json());
      rid = created.id;
      await tick(new Date());

      const reqView = await call("GET", `/blood-requests/${rid}`, "req");
      const reqJson = await reqView.text();
      expect(JSON.parse(reqJson)).toMatchObject({ counts: { notified: 2, accepted: 0, declined: 0 }, acceptedDonors: [] });
      expect(reqJson).not.toMatch(PHONE);
      for (const d of ["d1", "d2"]) {
        const text = await (await call("GET", `/blood-requests/${rid}`, d)).text();
        expect(text).not.toMatch(PHONE);
        expect(BloodRequestDetailResponse.parse(JSON.parse(text))).toMatchObject({ myRole: "donor", myResponse: "notified", contact: null });
        const list = BloodRequestListResponse.parse(await (await call("GET", "/donor/requests", d)).json());
        expect(list.requests.map((x) => x.id)).toEqual([rid]);
      }
      expect(await call("GET", "/blood-requests", "req").then((r) => r.text())).not.toMatch(PHONE);

      const everything = JSON.stringify([await outbox(rid), await t.db.select().from(auditLog), t.logs]);
      expect(everything).not.toMatch(PHONE);
      for (const w of Object.keys(phones)) expect(everything).not.toContain(phones[w]!.slice(3));
      expect(JSON.stringify(await outbox(rid))).not.toContain("Synthetic Hospital");
      for (const o of await outbox(rid)) {
        const r = renderTemplate("blood_request", "en", o.params as never);
        expect(`${r.title} ${r.body}`).not.toMatch(PHONE);
        expect(`${r.title} ${r.body}`).not.toContain("Synthetic Hospital");
      }
    });

    it("404 for anyone not the requester or a matched donor", async () => {
      // A stranger who has their own, different request is still a stranger to this one.
      expect((await call("POST", "/blood-requests", "stranger", { ...hbody(), district: "idukki" })).status).toBe(201);
      for (const who of ["stranger", "admin"]) {
        for (const [m, p, b] of [["GET", `/blood-requests/${rid}`], ["POST", `/blood-requests/${rid}/respond`, { response: "accepted" }], ["POST", `/blood-requests/${rid}/close`]] as const) {
          const r = await call(m, p, who, b);
          expect([who, p, r.status]).toEqual([who, p, 404]);
        }
      }
      // The requester cannot respond to their own request, and a donor cannot close it.
      expect((await call("POST", `/blood-requests/${rid}/respond`, "req", { response: "accepted" })).status).toBe(404);
      expect((await call("POST", `/blood-requests/${rid}/close`, "d1")).status).toBe(404);
      expect((await call("GET", "/blood-requests/not-a-uuid", "req")).status).toBe(404);
      expect((await call("POST", `/blood-requests/${rid}/respond`, "d1", { response: "accept" })).status).toBe(400);
    });

    it("a decline reveals nothing; an accept reveals only that pair", async () => {
      expect((await call("POST", `/blood-requests/${rid}/respond`, "d2", { response: "declined" })).status).toBe(200);
      let text = await (await call("GET", `/blood-requests/${rid}`, "req")).text();
      expect(text).not.toMatch(PHONE);
      expect((await call("GET", "/donor/requests", "d2").then((r) => r.json())) as { requests: unknown[] }).toEqual({ requests: [] });

      const acc = await call("POST", `/blood-requests/${rid}/respond`, "d1", { response: "accepted" });
      expect(acc.status).toBe(200);
      expect(BloodRequestSummary.parse(await acc.json())).toMatchObject({ myResponse: "accepted", contact: { name: "REQ", phone: phones.req } });

      text = await (await call("GET", `/blood-requests/${rid}`, "req")).text();
      expect(JSON.parse(text)).toMatchObject({ counts: { notified: 2, accepted: 1, declined: 1 }, acceptedDonors: [{ firstName: "D1", phone: phones.d1 }] });
      expect(text).not.toContain(phones.d2!);
      // The declined donor still sees no contact, and never sees the other donor.
      const d2 = await (await call("GET", `/blood-requests/${rid}`, "d2")).text();
      expect(JSON.parse(d2)).toMatchObject({ myResponse: "declined", contact: null });
      expect(d2).not.toMatch(PHONE);
      const d1 = await (await call("GET", `/blood-requests/${rid}`, "d1")).text();
      expect(d1).not.toContain(phones.d2!);
      // Still hidden from everyone else.
      expect((await call("GET", `/blood-requests/${rid}`, "stranger")).status).toBe(404);
      // The accept audit row holds an enum, not the phone.
      const rows = (await audits("blood_request.respond")).filter((x) => x.resourceId === rid);
      expect(JSON.stringify(rows)).not.toMatch(PHONE);
      expect(JSON.stringify(t.logs)).not.toMatch(PHONE);
    });

    it("close over http returns the contract shape; an empty body means closed", async () => {
      const r = await call("POST", `/blood-requests/${rid}/close`, "req");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ id: rid, status: "closed" });
      expect((await call("POST", `/blood-requests/${rid}/respond`, "d1", { response: "declined" })).status).toBe(410);
      expect((await call("POST", `/blood-requests/${rid}/close`, "req", { fulfilled: "yes" })).status).toBe(400);
    });

    it("every mutation left an audit row of ids and counts", async () => {
      const acts = ["blood_request.create", "blood_request.match", "blood_request.respond", "blood_request.close"];
      const rows = (await t.db.select().from(auditLog).where(inArray(auditLog.action, acts))).filter((x) => x.resourceId === rid);
      expect(new Set(rows.map((x) => x.action))).toEqual(new Set(acts));
    });
  });
});
