import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShowcaseSection } from "@/components/showcase/ShowcaseSection";
import { buildExport } from "@/lib/db/export";
import { openDb } from "@/lib/db/idb";
import { visibleProfiles } from "@/lib/db/profiles";
import { localDateIn } from "@/lib/plan/dates";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { SessionManager, StaleSessionError } from "@/lib/session/session";
import { showcase } from "@/lib/showcase/data";
import { isShowcaseEnabled } from "@/lib/showcase/flag";
import { prescriptionImage } from "@/lib/showcase/prescription";
import { seedShowcaseProfiles, showcaseRepositories } from "@/lib/showcase/seed";

const { ammachi, priya } = showcase.profiles;
const ACCOUNT = { id: "00000000-0000-4000-8000-000000194061", email: ammachi.email };
const NOW = new Date("2026-12-11T17:40:00.000Z"); // 23:10 in Kolkata
const OWNER = "00000000-0000-4000-8000-000000194069";

vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({ status: "ready" }),
}));
vi.mock("@/lib/i18n/context", async () => {
  const { createT } = await import("@/lib/i18n/t");
  return { useT: () => createT("en-IN") };
});
vi.mock("@/lib/account/useAccount", () => ({
  useAccount: () => ({ status: "signed_in", user: { email: "ammachi@example.test" } }),
}));

async function rehearsal(now = NOW) {
  const db = await openDb(new IDBFactory());
  const dependencies = {
    ...showcaseRepositories(db, now),
    session: new SessionManager(),
    account: ACCOUNT,
    prescription: prescriptionImage,
  };
  return { ...dependencies, db, seed: (at = now) => seedShowcaseProfiles(dependencies, at), dependencies };
}

async function addOwner(world: Awaited<ReturnType<typeof rehearsal>>) {
  await world.profiles.create({
    displayName: "Existing Fixture Owner", relation: "Self", locale: "en-IN", timezone: "Asia/Kolkata",
  }, OWNER);
  await world.profiles.setActive(OWNER);
  world.session.switchTo(OWNER);
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SVA_SHOWCASE", "1"));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("showcase build gate", () => {
  it.each([undefined, "0", "true"])("renders no control and prevents seeding with the flag %s", async (value) => {
    vi.stubEnv("NEXT_PUBLIC_SVA_SHOWCASE", value);
    expect(isShowcaseEnabled()).toBe(false);
    expect(renderToStaticMarkup(createElement(ShowcaseSection))).toBe("");
    const world = await rehearsal();
    await expect(world.seed()).rejects.toThrow("Showcase is disabled");
    expect(await world.profiles.list()).toEqual([]);
  });

  it("requires the exact flag and the dedicated synthetic account", async () => {
    expect(isShowcaseEnabled()).toBe(true);
    const html = renderToStaticMarkup(createElement(ShowcaseSection));
    expect(html).toContain("Showcase kit (synthetic data)");
    expect(html).toContain("Load showcase profiles");
    const world = await rehearsal();
    await expect(seedShowcaseProfiles({
      ...world.dependencies,
      account: { id: ACCOUNT.id, email: "other-account@example.test" },
    }, NOW)).rejects.toThrow("Showcase is disabled");
    expect(await world.profiles.list()).toEqual([]);
  });
});

describe("showcase repository seed", () => {
  it("matches the source fixture and uses a real JPEG supported by the document repository", async () => {
    const file = readFileSync(new URL("../../../fixtures/showcase/data.json", import.meta.url), "utf8");
    expect(showcase).toEqual(JSON.parse(file));
    const image = prescriptionImage();
    expect(image.mime).toBe("image/jpeg");
    expect(image.blob.type).toBe("image/jpeg");
    expect([...new Uint8Array(await image.blob.slice(0, 3).arrayBuffer())]).toEqual([255, 216, 255]);
  });

  it("seeds the two locales, one confirmed source per case and exactly two of three doses", async () => {
    const w = await rehearsal();
    expect(await w.seed()).toEqual({ profileIds: [ammachi.id, priya.id], summary: "showcase.ready" });
    const all = await w.profiles.list();
    expect(visibleProfiles(all, ACCOUNT.id)).toHaveLength(2);
    expect(visibleProfiles(all, "unrelated-account").map((profile) => profile.id)).toEqual([ammachi.id]);
    expect(all).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: ammachi.id, locale: "ml-IN", timezone: showcase.timeZone, synthetic: true }),
      expect.objectContaining({ id: priya.id, locale: "hi-IN", timezone: showcase.timeZone, synthetic: true }),
    ]));
    expect(await w.profiles.getActive()).toMatchObject({ id: ammachi.id });
    expect(w.session.current().profileId).toBe(ammachi.id);

    const kept = await w.consultations.list(ammachi.id);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ source: "fixture", fixtureId: ammachi.segmentId, latestRevision: 2 });
    const revs = await w.consultations.revisions(ammachi.id, kept[0].id);
    expect(revs.map((r) => r.segments[0].speaker)).toEqual(["unknown", "doctor"]);
    const plans = await w.plans.listActive(ammachi.id);
    expect(plans).toHaveLength(3);
    for (const plan of plans) {
      expect(plan).toMatchObject({
        consultationId: kept[0].id,
        transcriptRevision: 2,
        verification: { method: "prescription_checked", attestedFields: expect.arrayContaining(["name", "dose", "frequency", "startDate"]) },
        provenance: { transcriptRetained: true },
      });
    }

    const reports = await w.doses.reports(ammachi.id);
    const occurrences = todaysOccurrences(plans, reports, {}, NOW, showcase.timeZone);
    expect(occurrences.map((o) => [o.slot, o.state])).toEqual([
      ["after-breakfast", "taken"], ["after-lunch", "taken"], ["after-dinner", "not_reported"],
    ]);
    expect(await w.plans.listFollowUps(ammachi.id)).toMatchObject([{ localDate: "2026-12-25", status: "reminder" }]);
    expect(await w.observations.list(ammachi.id)).toMatchObject([{ metric: "fasting blood glucose", valueRaw: "130" }]);
    expect(await w.documents.list(ammachi.id)).toMatchObject([{ id: ammachi.documentId, type: "prescription", mime: "image/jpeg", ocr: null }]);
    const file = await w.documents.blob(ammachi.id, ammachi.documentId);
    expect(file?.blob.size).toBe(prescriptionImage().blob.size);
    await expect(w.documents.get(priya.id, ammachi.documentId)).rejects.toMatchObject({ reason: "profile" });
    await w.profiles.setActive(priya.id);
    w.session.switchTo(priya.id);
    expect(await w.documents.get(priya.id, ammachi.documentId)).toBeNull();
    expect(await w.profiles.get(ammachi.id)).toMatchObject({
      emergencyCard: { bloodGroup: "O+", contacts: [expect.objectContaining({ name: "Arjun" })] },
    });
    expect(await w.plans.listActive(priya.id)).toHaveLength(1);
    expect(await w.symptoms.list(priya.id)).toMatchObject([{ description: priya.symptom }]);
  });

  it("is repeatable across multiple clicks and rotates today's occurrence ids using Kolkata dates", async () => {
    const w = await rehearsal();
    await w.seed();
    const initial = await buildExport(w.db, ammachi.id, NOW);
    await w.seed();
    expect(await buildExport(w.db, ammachi.id, NOW)).toEqual(initial);

    const tomorrow = new Date("2026-12-11T18:45:00.000Z");
    await w.seed(tomorrow);
    expect(localDateIn(tomorrow, showcase.timeZone)).toBe("2026-12-12");
    const rotated = await buildExport(w.db, ammachi.id, tomorrow);
    expect(rotated.counts).toEqual({ ...initial.counts, doseReports: 4 });
    expect(rotated.records.doseReports).toEqual(expect.arrayContaining([
      expect.objectContaining({ date: "2026-12-12", slot: "after-breakfast", status: "taken" }),
      expect.objectContaining({ date: "2026-12-12", slot: "after-lunch", status: "taken" }),
    ]));
  });

  it("never mixes an existing owner profile or Priya's records into Ammachi's export", async () => {
    const w = await rehearsal();
    await addOwner(w);
    await w.seed();
    const [primary, secondary, existing] = await Promise.all([
      buildExport(w.db, ammachi.id, NOW),
      buildExport(w.db, priya.id, NOW),
      buildExport(w.db, OWNER, NOW),
    ]);
    expect(primary).toMatchObject({
      profile: { id: ammachi.id, dependantOf: ACCOUNT.id }, synthetic: true,
      counts: { consultations: 1, medicationPlans: 3, doseReports: 2, documentBlobs: 1, symptoms: 0, observations: 1 },
    });
    expect(primary.records.documentBlobs).toEqual([]);
    for (const records of Object.values(primary.records)) {
      for (const record of records) expect(record).toMatchObject({ profileId: ammachi.id });
    }
    expect(secondary.counts).toMatchObject({ medicationPlans: 1, symptoms: 1, documents: 0, observations: 0 });
    expect(Object.values(existing.counts).every((count) => count === 0)).toBe(true);
  });

  it("stops on a session switch and safely resumes without writing to the newly selected profile", async () => {
    const w = await rehearsal();
    await addOwner(w);
    const read = w.plans.listVersions.bind(w.plans);
    vi.spyOn(w.plans, "listVersions").mockImplementationOnce(async (id) => {
      await w.profiles.setActive(OWNER);
      w.session.switchTo(OWNER);
      return read(id);
    });
    await expect(w.seed()).rejects.toBeInstanceOf(StaleSessionError);
    expect(w.session.current().profileId).toBe(OWNER);
    expect(await w.profiles.getActive()).toMatchObject({ id: OWNER });
    expect(await w.consultations.list(OWNER)).toEqual([]);
    expect(await w.plans.listVersions(OWNER)).toEqual([]);
    await w.seed();
    expect(await w.consultations.list(ammachi.id)).toHaveLength(1);
    expect(await w.plans.listActive(ammachi.id)).toHaveLength(3);
  });

  it("resumes after device storage fails between a transcript and the rest of the fixture", async () => {
    const w = await rehearsal();
    await addOwner(w);
    vi.spyOn(w.documents, "add").mockRejectedValueOnce(new Error("Test storage fault"));
    await expect(w.seed()).rejects.toThrow("Test storage fault");
    expect(await w.profiles.getActive()).toMatchObject({ id: OWNER });
    expect(await w.consultations.list(ammachi.id)).toHaveLength(1);
    await w.seed();
    expect(await w.consultations.list(ammachi.id)).toHaveLength(1);
    expect(await w.documents.list(ammachi.id)).toHaveLength(1);
    expect(await w.plans.listActive(priya.id)).toHaveLength(1);
  });

  it("does not overwrite a rehearsed emergency card or a reported evening dose", async () => {
    const w = await rehearsal();
    await w.seed();
    const original = (await w.profiles.get(ammachi.id))?.emergencyCard;
    expect(original).toBeDefined();
    if (!original) throw new Error("Missing fixture emergency card");
    const { reviewedAt, ...card } = original;
    expect(reviewedAt).toBe(NOW.toISOString());
    await w.profiles.saveEmergencyCard(ammachi.id, { ...card, allergies: "Updated fictional note" });
    const plans = await w.plans.listActive(ammachi.id);
    const evening = todaysOccurrences(plans, [], {}, NOW, showcase.timeZone).find(({ slot }) => slot === "after-dinner");
    if (!evening) throw new Error("Missing fixture dose");
    await w.doses.report({ activeProfileId: ammachi.id, occurrenceId: evening.id, status: "skipped", now: NOW });
    await w.seed();
    expect(await w.profiles.get(ammachi.id)).toMatchObject({ emergencyCard: { allergies: "Updated fictional note" } });
    expect(await w.doses.reports(ammachi.id)).toContainEqual(expect.objectContaining({ id: evening.id, status: "skipped" }));
  });
});
