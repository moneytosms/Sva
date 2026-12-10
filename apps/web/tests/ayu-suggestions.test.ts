import { describe, expect, it } from "vitest";
import type { Records } from "../lib/ayu/answer";
import { classify } from "../lib/ayu/rules";
import { buildSuggestions, helpExamples } from "../lib/ayu/suggestions";
import type { ConsultationDraft } from "../lib/consultation/model";
import type { FollowUp, MedicationPlan } from "../lib/db/plans";
import { MESSAGES } from "../lib/i18n/messages";
import type { LocaleCode } from "../lib/i18n/types";

const LOCALES: LocaleCode[] = ["en-IN", "ml-IN", "hi-IN"];
const PROFILE = "00000001-0b7d-4e57-9a43-3c5f1d2b8e10";
const TZ = "Asia/Kolkata";
// 2026-11-30 12:00 IST
const NOON = new Date(Date.parse("2026-11-30T06:30:00Z"));

const plan = (over: Partial<MedicationPlan>): MedicationPlan => ({
  id: "p1:v1",
  profileId: PROFILE,
  candidateId: "p1",
  candidateVersion: 1,
  consultationId: "c1",
  transcriptRevision: 1,
  nameRaw: "Testmed",
  strength: null,
  dose: { value: 1, unit: "tablet", raw: "1 tablet" },
  frequency: "daily",
  weekday: null,
  mealTiming: null,
  explicitTimes: ["08:00"],
  startDate: null,
  endDate: null,
  status: "active",
  verification: { method: "prescription_checked", verifiedAt: "2026-11-29T04:00:00Z", attestedFields: [] },
  provenance: { transcriptRetained: false, quotes: [] },
  createdAt: "2026-11-29T04:00:00Z",
  ...over,
});

const followUp = (localDate: string, status: FollowUp["status"] = "reminder"): FollowUp => ({
  id: "f1",
  profileId: PROFILE,
  candidateId: "f1",
  candidateVersion: 1,
  consultationId: "c1",
  transcriptRevision: 1,
  localDate,
  localTime: null,
  facility: null,
  status,
  resolvedFrom: null,
  verification: { method: "clinician_confirmed", verifiedAt: "2026-11-29T04:00:00Z", attestedFields: [] },
  provenance: { transcriptRetained: false, quotes: [] },
  createdAt: "2026-11-29T04:00:00Z",
});

const draft: ConsultationDraft = { id: "d1", profileId: PROFILE, source: "manual", fixtureId: null, locale: "en-IN", retained: true, consentId: null, status: "draft", createdAt: "2026-11-28T05:00:00Z", updatedAt: "2026-11-28T05:00:00Z", latestRevision: 1 };

const records = (over: Partial<Records> = {}): Records => ({ profileId: PROFILE, plans: [], reports: [], prefs: {}, snoozes: [], followUps: [], tasks: [], drafts: [], ...over });

const PROFILES: Record<string, Records> = {
  empty: records(),
  evening: records({ plans: [plan({ explicitTimes: ["20:00"] })] }),
  dinner: records({ plans: [plan({ explicitTimes: null, mealTiming: { relation: "after", meal: "dinner" } })] }),
  morning: records({ plans: [plan({})] }),
  followUp: records({ followUps: [followUp("2026-12-14")] }),
  consultation: records({ drafts: [{ draft, latest: null }] }),
  full: records({ plans: [plan({ explicitTimes: ["20:00"] })], followUps: [followUp("2026-12-14", "confirmed_booking")], drafts: [{ draft, latest: null }] }),
};

const chips = (r: Records, locale: LocaleCode = "en-IN") => buildSuggestions({ records: r, locale, now: NOON, timeZone: TZ });
const ids = (r: Records) => chips(r).map((c) => c.id);

describe("every suggestion passes classify()", () => {
  for (const locale of LOCALES) {
    it(`${locale} chips for every profile shape and their intents`, () => {
      for (const [name, r] of Object.entries(PROFILES)) {
        for (const c of chips(r, locale)) {
          const got = classify(c.text);
          expect(got.intent, `${locale} ${name} chip "${c.text}"`).toBe(c.intent);
        }
      }
    });

    it(`${locale} help examples`, () => {
      const groups = helpExamples(locale);
      expect(groups.length).toBeGreaterThan(0);
      for (const g of groups) {
        expect(g.category).not.toBe("");
        for (const q of g.questions) expect(["QUERY_TODAY", "QUERY_NEXT_APPOINTMENT", "QUERY_CONSULTATION"], `${locale} example "${q}"`).toContain(classify(q).intent);
      }
    });
  }

  it("ml and hi chips are native text, not the English fallback", () => {
    for (const locale of ["ml-IN", "hi-IN"] as const) {
      const en = chips(PROFILES.full).map((c) => c.text);
      expect(chips(PROFILES.full, locale).map((c) => c.text).filter((x) => en.includes(x))).toEqual([]);
    }
  });

  it("ml and hi help catalog entries are marked unreviewed", () => {
    for (const k of Object.keys(MESSAGES.en).filter((x) => x.startsWith("ayuHelp."))) {
      for (const l of ["ml", "hi"] as const) expect(MESSAGES[l][k as keyof typeof MESSAGES.ml].reviewed).toBe(false);
    }
  });
});

describe("chips follow the records", () => {
  it("empty profile gets at most 2 safe starter chips", () => {
    expect(ids(PROFILES.empty)).toEqual(["today", "followUp"]);
  });

  it("evening chip only with an evening or dinner occurrence today", () => {
    expect(ids(PROFILES.evening)).toContain("evening");
    expect(ids(PROFILES.dinner)).toContain("evening");
    expect(ids(PROFILES.morning)).not.toContain("evening");
    expect(ids(PROFILES.empty)).not.toContain("evening");
  });

  it("follow-up chip only with an upcoming reminder or booking", () => {
    expect(ids(PROFILES.followUp)).toContain("followUp");
    expect(ids(records({ followUps: [followUp("2026-11-20")] }))).not.toContain("followUp");
    expect(ids(records({ followUps: [followUp("2026-12-14", "cancelled")] }))).not.toContain("followUp");
    expect(ids(PROFILES.morning)).not.toContain("followUp");
  });

  it("consultation chip only when a consultation exists", () => {
    expect(ids(PROFILES.consultation)).toContain("consult");
    expect(ids(PROFILES.empty)).not.toContain("consult");
  });

  it("never exceeds 4 chips and never names a medicine or date", () => {
    const all = chips(PROFILES.full);
    expect(all.length).toBeLessThanOrEqual(4);
    for (const c of all) expect(c.text).not.toMatch(/testmed|\d/i);
  });

  it("is deterministic", () => {
    expect(chips(PROFILES.full)).toEqual(chips(PROFILES.full));
  });
});
