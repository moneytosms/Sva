import { describe, expect, it } from "vitest";
import type { Records } from "../lib/ayu/answer";
import { activePlanFacts, detectPlanQuestion } from "../lib/ayu/tasks/plan";
import { detectVisitPrep } from "../lib/ayu/tasks/visitPrep";
import type { ConsultationDraft } from "../lib/consultation/model";
import type { MedicationPlan } from "../lib/db/plans";
import { TWO_PROFILES } from "./helpers/twoProfiles";

const [MEERA, ARJUN] = TWO_PROFILES.map((p) => p.id);
const TZ = "Asia/Kolkata";
const C_RETAINED = "c0000010-0b7d-4e57-9a43-3c5f1d2b8e10";

let n = 0;
function plan(over: Partial<MedicationPlan>): MedicationPlan {
  n += 1;
  const cid = `${String(n).padStart(8, "0")}-0b7d-4e57-9a43-3c5f1d2b8e10`;
  return {
    id: `${cid}:v1`,
    profileId: MEERA,
    candidateId: cid,
    candidateVersion: 1,
    consultationId: C_RETAINED,
    transcriptRevision: 1,
    nameRaw: "metformin",
    strength: { value: 500, unit: "mg", raw: "500 mg" },
    dose: { value: 1, unit: "tablet", raw: "1 tablet" },
    frequency: "daily",
    weekday: null,
    mealTiming: null,
    explicitTimes: null,
    startDate: null,
    endDate: null,
    status: "active",
    verification: { method: "prescription_checked", verifiedAt: "2026-11-29T04:00:00Z", attestedFields: [] },
    provenance: { transcriptRetained: false, quotes: [] },
    createdAt: "2026-11-29T04:00:00Z",
    ...over,
  };
}

function draft(id: string, profileId: string, createdAt: string): { draft: ConsultationDraft; latest: null } {
  return {
    draft: {
      id,
      profileId,
      source: "manual",
      fixtureId: null,
      locale: "en-IN",
      retained: true,
      consentId: null,
      status: "draft",
      createdAt,
      updatedAt: createdAt,
      latestRevision: 1,
    },
    latest: null,
  };
}

function records(over: Partial<Records> = {}): Records {
  return {
    profileId: MEERA,
    plans: [],
    reports: [],
    prefs: {},
    snoozes: [],
    followUps: [],
    tasks: [],
    drafts: [draft(C_RETAINED, MEERA, "2026-11-28T04:45:00Z")],
    ...over,
  };
}

describe("detectPlanQuestion", () => {
  it("detects active-plan questions across supported languages", () => {
    expect(detectPlanQuestion("What medicines am I taking?")).toBe(true);
    expect(detectPlanQuestion("  Show me MY CARE PLAN please ")).toBe(true);
    expect(detectPlanQuestion("list my medicines")).toBe(true);
    expect(detectPlanQuestion("current medicines")).toBe(true);
    expect(detectPlanQuestion("active plan")).toBe(true);
    expect(detectPlanQuestion("मेरी दवाइयां बताओ")).toBe(true);
    expect(detectPlanQuestion("എന്റെ മരുന്നുകൾ എന്തൊക്കെയാണ്")).toBe(true);
  });

  it("returns false for unrelated questions", () => {
    expect(detectPlanQuestion("What is due today?")).toBe(false);
    expect(detectPlanQuestion("help me prepare for my visit")).toBe(false);
    expect(detectPlanQuestion("")).toBe(false);
  });
});

describe("detectVisitPrep", () => {
  it("detects visit-prep questions across supported languages", () => {
    expect(detectVisitPrep("help me prepare for my visit")).toBe(true);
    expect(detectVisitPrep("Can I see a VISIT SUMMARY?")).toBe(true);
    expect(detectVisitPrep("summary for the doctor")).toBe(true);
    expect(detectVisitPrep("prepare my next appointment")).toBe(true);
    expect(detectVisitPrep("डॉक्टर के लिए सारांश")).toBe(true);
    expect(detectVisitPrep("ഡോക്ടർക്ക് സംഗ്രഹം തയ്യാറാക്കൂ")).toBe(true);
  });

  it("returns false for unrelated questions", () => {
    expect(detectVisitPrep("What medicines am I taking?")).toBe(false);
    expect(detectVisitPrep("What is due today?")).toBe(false);
    expect(detectVisitPrep("")).toBe(false);
  });
});

describe("activePlanFacts", () => {
  it("excludes retired versions and another profile's plans, and sorts by medicine name", () => {
    const retired = plan({
      id: "00000001-0b7d-4e57-9a43-3c5f1d2b8e10:v1",
      nameRaw: "Metformin",
      strength: { value: 500, unit: "mg", raw: "500 mg" },
      status: "superseded",
      supersededAt: "2026-11-29T05:00:00Z",
      supersededBy: "00000001-0b7d-4e57-9a43-3c5f1d2b8e10:v2",
    });
    const corrected = plan({
      id: "00000001-0b7d-4e57-9a43-3c5f1d2b8e10:v2",
      candidateVersion: 2,
      nameRaw: "Metformin",
      strength: { value: 850, unit: "mg", raw: "850 mg" },
      mealTiming: { relation: "after", meal: "breakfast" },
      verification: { method: "clinician_confirmed", verifiedAt: "2026-11-29T05:00:00Z", attestedFields: [] },
    });
    const amlodipine = plan({
      nameRaw: "Amlodipine",
      strength: { value: 5, unit: "mg", raw: "5 mg" },
      frequency: "twice_daily",
      explicitTimes: ["08:00", "20:00"],
    });
    const arjunPlan = plan({
      profileId: ARJUN,
      nameRaw: "Losartan",
    });

    const facts = activePlanFacts(records({ plans: [retired, corrected, amlodipine, arjunPlan] }), TZ);
    expect(facts).toEqual([
      {
        planId: amlodipine.id,
        medicine: "Amlodipine",
        strength: "5 mg",
        dose: "1 tablet",
        timing: "Twice daily, at 08:00, 20:00",
        verifiedOn: "2026-11-29",
        consultationId: C_RETAINED,
        consultationDate: "2026-11-28",
      },
      {
        planId: corrected.id,
        medicine: "Metformin",
        strength: "850 mg",
        dose: "1 tablet",
        timing: "Daily, after breakfast",
        verifiedOn: "2026-11-29",
        consultationId: C_RETAINED,
        consultationDate: "2026-11-28",
      },
    ]);
  });

  it("maps consultationDate from consultationsOf and returns null when unknown", () => {
    const known = plan({ consultationId: C_RETAINED, nameRaw: "Amlodipine" });
    const unknown = plan({ consultationId: "", nameRaw: "Atorvastatin", strength: null });

    const facts = activePlanFacts(records({ plans: [unknown, known] }), TZ);
    expect(facts.map((f) => ({ medicine: f.medicine, consultationId: f.consultationId, consultationDate: f.consultationDate }))).toEqual([
      { medicine: "Amlodipine", consultationId: C_RETAINED, consultationDate: "2026-11-28" },
      { medicine: "Atorvastatin", consultationId: null, consultationDate: null },
    ]);
  });

  it("formats verifiedOn as the local date in the given time zone", () => {
    // 2026-11-29T19:00:00Z is 2026-11-30T00:30:00+05:30 in Asia/Kolkata.
    const lateUtc = plan({
      verification: { method: "prescription_checked", verifiedAt: "2026-11-29T19:00:00Z", attestedFields: [] },
    });
    const r = records({
      plans: [lateUtc],
      drafts: [draft(C_RETAINED, MEERA, "2026-11-28T19:00:00Z")],
    });

    const ist = activePlanFacts(r, "Asia/Kolkata");
    const utc = activePlanFacts(r, "UTC");
    expect(ist[0].verifiedOn).toBe("2026-11-30");
    expect(ist[0].consultationDate).toBe("2026-11-29");
    expect(utc[0].verifiedOn).toBe("2026-11-29");
    expect(utc[0].consultationDate).toBe("2026-11-28");
  });

  it("keeps the medicine name unchanged byte for byte", () => {
    const exactName = "Glycomet-GP 1 (SR) / മെറ്റ്ഫോർമിൻ";
    const p = plan({ nameRaw: exactName });
    const facts = activePlanFacts(records({ plans: [p] }), TZ);
    expect(facts).toHaveLength(1);
    expect(facts[0].medicine).toBe(exactName);
  });
});
