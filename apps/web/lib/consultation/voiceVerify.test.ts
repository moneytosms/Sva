import type { TranscriptRevision } from "@sva/contracts";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { fastPath } from "@/lib/agent";
import { ConsultationRepository } from "@/lib/db/consultations";
import { openDb } from "@/lib/db/idb";
import { PlanRepository } from "@/lib/db/plans";
import { ProfileRepository } from "@/lib/db/profiles";
import { createT } from "@/lib/i18n/t";
import { seedTwo, TWO_PROFILES } from "../../tests/helpers/twoProfiles";
import { extractRequest } from "./extract";
import { extractLocal } from "./rules";
import { newSegment } from "./segments";
import { parseValue, setActiveVerify, verifyText, VoiceVerify, type VerifyView, yesNo } from "./voiceVerify";

const ME = TWO_PROFILES[0].id;

async function world(words: string) {
  const db = await openDb(new IDBFactory());
  await seedTwo(new ProfileRepository(db));
  await new ProfileRepository(db).setActive(ME);
  const store = new ConsultationRepository(db);
  const plans = new PlanRepository(db);
  const { revision } = await store.create({ profileId: ME, source: "manual", fixtureId: null, locale: "en-IN", segments: [newSegment(words)] });
  const { consultationId, profileId, source, locale, segments } = revision;
  const transcript: TranscriptRevision = { consultationId, profileId, revision: 1, source, locale, segments };
  const proposals = extractLocal(extractRequest(transcript, crypto.randomUUID(), new Date().toISOString(), "Asia/Kolkata"))
    .candidates.flatMap((c) => (c.kind === "medication" ? [c] : []));
  const controller = new VoiceVerify(transcript, proposals, {
    labelDoctor: async (from, ids) => {
      const next = from.segments.map((s) => (ids.includes(s.id) ? { ...s, speaker: "doctor" as const, attributionSource: "user_labeled" as const } : s));
      const saved = await store.addRevision(ME, from.consultationId, from.revision, next);
      return { ...from, revision: saved.revision, segments: saved.segments };
    },
    apply: async (record) => (await plans.applyMedication({ activeProfileId: ME, record, transcript: null })).plan,
  });
  return { controller, plans };
}

const step = (v: VerifyView) => (v.kind === "ask" ? v.step : "done");

describe("voice verification", () => {
  it("asks every field and activates only after the last yes", async () => {
    const { controller, plans } = await world("Take Metformin 500 mg 1 tablet daily after breakfast");
    const asked: string[] = [];
    while (controller.view().kind === "ask") {
      expect(await plans.listActive(ME)).toHaveLength(0);
      asked.push(step(controller.view()));
      await controller.hear("yes");
    }
    expect(asked).toEqual(["speaker", "name", "strength", "dose", "frequency", "mealTiming", "notSaid", "method"]);
    const [plan] = await plans.listActive(ME);
    expect(plan.verification.attestedFields).toHaveLength(8);
    expect(plan.verification.method).toBe("clinician_confirmed");
    expect(controller.view()).toMatchObject({ kind: "done", added: [{ times: ["09:30"] }], left: 0 });
  });

  it("asks for what was not said, offers reminder times, and stores corrections as the person's own", async () => {
    const { controller, plans } = await world("Ibuprofen 400 mg twice a day after food for 5 days");
    await controller.hear("yes"); // speaker
    await controller.hear("yes"); // name
    await controller.hear("no"); // strength
    await controller.hear("200 mg");
    expect(controller.view()).toMatchObject({ step: "dose", editing: true });
    await controller.hear("yes"); // nothing to confirm yet
    expect(step(controller.view())).toBe("dose");
    await controller.hear("one tablet");
    await controller.hear("yes"); // frequency
    await controller.hear("yes"); // meal
    expect(controller.view()).toMatchObject({ step: "explicitTimes", editing: false, form: { times: "09:30, 20:30" } });
    expect(verifyText(controller.view(), createT("en-IN"), "en-IN").question).toMatch(/did not say clock times/);
    await controller.hear("no");
    await controller.hear("8 am and 8 pm");
    await controller.hear("yes"); // not said
    await controller.hear("no"); // doctor did not confirm
    expect(step(controller.view())).toBe("methodRx");
    await controller.hear("yes");
    const [plan] = await plans.listActive(ME);
    expect(plan.strength?.value).toBe(200);
    expect(plan.explicitTimes).toEqual(["08:00", "20:00"]);
    expect(plan.verification.method).toBe("prescription_checked");
    expect(plan.provenance.quotes.map((q) => q.field)).not.toContain("strength");
  });

  it("adds nothing when the doctor did not say it, or it was never checked", async () => {
    const a = await world("Take Metformin 500 mg 1 tablet daily after breakfast");
    await a.controller.hear("no");
    expect(a.controller.view()).toMatchObject({ kind: "done", left: 1 });
    const b = await world("Take Metformin 500 mg 1 tablet daily after breakfast");
    while (step(b.controller.view()) !== "method") await b.controller.hear("yes");
    await b.controller.hear("no");
    await b.controller.hear("no");
    expect(await b.plans.listActive(ME)).toHaveLength(0);
  });

  it("routes a spoken answer on the device, and only while a question is open", async () => {
    const { controller } = await world("Take Metformin 500 mg 1 tablet daily after breakfast");
    expect(fastPath("yes", "en")).toBeNull();
    setActiveVerify(controller);
    expect(fastPath("Yes.", "en")).toMatchObject({ name: "confirm_field" });
    expect(fastPath("ശരി", "ml")).toMatchObject({ name: "confirm_field" });
    expect(fastPath("maybe", "en")).toBeNull();
    setActiveVerify(null);
  });

  it("reads only whole answers and clear values", () => {
    expect([yesNo("haan"), yesNo("അല്ല"), yesNo("no, not today"), yesNo("yes and also")]).toEqual(["yes", "no", null, null]);
    expect(parseValue("explicitTimes", "8")).toBeNull();
    expect(parseValue("frequency", "sometimes")).toBeNull();
    expect(parseValue("mealTiming", "after food")).toEqual({ mealRelation: "after", meal: "food" });
  });
});
