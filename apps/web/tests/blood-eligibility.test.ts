import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BLOOD_GROUPS, BLOOD_COMPONENTS, KERALA_DISTRICTS } from "@/lib/blood/constants";
import {
  checkInput,
  emptyInput,
  evaluateEligibility,
  type EligibilityInput,
  type EligibilityResult,
  PERMANENT_IDS,
  RULES,
  type RuleId,
  type Sex,
  TIMED,
  TIMED_IDS,
  type TimedId,
  type Tri,
} from "@/lib/blood/eligibility";
import { BLOOD_HUB_ITEMS } from "@/lib/blood/hub";
import { BLOOD_POINTERS } from "@/lib/blood/pointers";
import { blank, ResultCard, resultLines, toInput } from "@/components/blood/EligibilityCheck";
import { MESSAGES } from "@/lib/i18n/all";
import { blood } from "@/lib/i18n/messages/blood";
import { createT } from "@/lib/i18n/t";
import type { TranslatedMessageValue } from "@/lib/i18n/types";
import { addDays } from "@/lib/plan/dates";

// National Standards for Blood Centres (MoHFW, 2022), Annexure 4, "Criteria for Selection of Blood Donor".
// Clause numbers below are its S.No. column. Frozen today: no Date.now anywhere in these tests.
const TODAY = "2026-12-10";
const seen = new Set<RuleId>();

const base = (p: Partial<EligibilityInput> = {}, sex: Sex = "male"): EligibilityInput => ({
  sex,
  age: 30,
  donated: "no",
  lastDonation: null,
  weightKg: 70,
  volume: 350,
  hb: null,
  timed: Object.fromEntries(TIMED_IDS.map((id) => [id, { answer: "no" as Tri, date: null }])),
  permanent: Object.fromEntries(PERMANENT_IDS.map((id) => [id, "no" as Tri])),
  ...p,
});

function run(i: EligibilityInput): EligibilityResult {
  const r = evaluateEligibility(i, TODAY);
  for (const x of r.reasons) seen.add(x.ruleId);
  return r;
}
const ids = (r: EligibilityResult) => r.reasons.map((x) => x.ruleId);
const donor = (days: number, sex: Sex) => base({ donated: "yes", lastDonation: addDays(TODAY, -days) }, sex);

afterEach(() => vi.unstubAllGlobals());

describe("baseline and input validity", () => {
  it("a complete, clear form may be eligible, with the centre's day-of checks listed", () => {
    const r = run(base());
    expect(r.outcome).toBe("may_be_eligible");
    expect(r.reasons).toEqual([]);
    expect(r.nextEligibleDate).toBeNull();
    expect(r.centreChecks).toEqual(["blood-pressure", "pulse", "temperature", "haemoglobin", "last-meal"]);
  });

  it("an empty form is invalid input and never eligible by default", () => {
    const e = emptyInput();
    expect(checkInput(e, TODAY).length).toBeGreaterThan(0);
    expect(evaluateEligibility(e, TODAY).outcome).toBe("ask_centre");
  });

  it("flags each missing or unusable field", () => {
    expect(checkInput(base({ age: null }), TODAY)).toContain("age");
    expect(checkInput(base({ age: Number.NaN }), TODAY)).toContain("age");
    expect(checkInput(base({ weightKg: null }), TODAY)).toContain("weight");
    expect(checkInput(base({ volume: null }), TODAY)).toContain("volume");
    expect(checkInput(base({ donated: null }), TODAY)).toContain("donated");
    expect(checkInput(base({ donated: "yes", lastDonation: null }), TODAY)).toContain("lastDonation");
    expect(checkInput(base({ donated: "yes", lastDonation: addDays(TODAY, 1) }), TODAY)).toContain("lastDonation");
    expect(checkInput(base({ hb: Number.NaN }), TODAY)).toContain("hb");
    expect(checkInput(base({ permanent: {} }), TODAY)).toContain("permanent.malignancy");
    expect(checkInput(base({ sex: null }), TODAY)).toContain("sex");
    for (const p of [{ age: null }, { weightKg: null }, { volume: null }, { sex: null }, { permanent: {} }] as Partial<EligibilityInput>[]) {
      expect(evaluateEligibility(base(p), TODAY).outcome).toBe("ask_centre");
    }
  });

  it("women-only questions are not required for a man, and are required when sex is not sure", () => {
    const man = base({ timed: Object.fromEntries(TIMED_IDS.filter((id) => !TIMED[id].femaleOnly).map((id) => [id, { answer: "no" as Tri, date: null }])) });
    expect(checkInput(man, TODAY)).toEqual([]);
    expect(checkInput({ ...man, sex: "unsure" }, TODAY)).toContain("timed.delivery");
  });
});

describe("age (Annexure 4, clause 2)", () => {
  it("17 asks the centre, 18 and 65 pass for a repeat donor, 66 asks the centre", () => {
    const rep = (age: number) => run(base({ age, donated: "yes", lastDonation: "2020-01-01" }));
    expect(ids(rep(17))).toEqual(["age-min"]);
    expect(rep(18).outcome).toBe("may_be_eligible");
    expect(rep(65).outcome).toBe("may_be_eligible");
    expect(ids(rep(66))).toEqual(["age-max"]);
  });

  it("a first-time donor over 60 asks the centre; 60 passes; 'not sure' if donated before also asks", () => {
    expect(run(base({ age: 60 })).outcome).toBe("may_be_eligible");
    expect(ids(run(base({ age: 61 })))).toEqual(["age-first-time"]);
    expect(ids(run(base({ age: 65 })))).toEqual(["age-first-time"]);
    expect(ids(run(base({ age: 62, donated: "unsure" })))).toContain("age-first-time");
  });
});

describe("weight by volume (clause 3)", () => {
  it("350 ml: 44 kg asks the centre, 45 passes", () => {
    expect(ids(run(base({ volume: 350, weightKg: 44 })))).toEqual(["weight-350"]);
    expect(run(base({ volume: 350, weightKg: 45 })).outcome).toBe("may_be_eligible");
  });
  it("450 ml: 55 kg asks the centre (needs more than 55), 56 passes", () => {
    expect(ids(run(base({ volume: 450, weightKg: 55 })))).toEqual(["weight-450"]);
    expect(run(base({ volume: 450, weightKg: 56 })).outcome).toBe("may_be_eligible");
    expect(run(base({ volume: 350, weightKg: 55 })).outcome).toBe("may_be_eligible");
  });
});

describe("interval since the last donation (clause 4)", () => {
  it("man: 89 days asks the centre, 90 and 91 pass", () => {
    const r = run(donor(89, "male"));
    expect(ids(r)).toEqual(["interval-male"]);
    expect(r.nextEligibleDate).toBe(addDays(TODAY, 1));
    expect(run(donor(90, "male")).outcome).toBe("may_be_eligible");
    expect(run(donor(91, "male")).outcome).toBe("may_be_eligible");
  });
  it("woman: 119 days asks the centre, 120 and 121 pass", () => {
    const r = run(donor(119, "female"));
    expect(ids(r)).toEqual(["interval-female"]);
    expect(r.nextEligibleDate).toBe(addDays(TODAY, 1));
    expect(run(donor(120, "female")).outcome).toBe("may_be_eligible");
    expect(run(donor(121, "female")).outcome).toBe("may_be_eligible");
  });
  it("woman aged 30, last donation 100 days ago: asks the centre, next date 20 days out", () => {
    const r = run(donor(100, "female"));
    expect(r.outcome).toBe("ask_centre");
    expect(r.nextEligibleDate).toBe(addDays(TODAY, 20));
  });
  it("sex 'not sure' asks the centre with interval-needs-sex", () => {
    const r = run(donor(400, "unsure"));
    expect(r.outcome).toBe("ask_centre");
    expect(ids(r)).toContain("interval-needs-sex");
  });
  it("no earlier donation is not a reason; 'not sure' about it is", () => {
    expect(ids(run(base({ donated: "no" })))).toEqual([]);
    expect(ids(run(base({ donated: "unsure" })))).toEqual(["interval-unsure"]);
  });
});

describe("haemoglobin (clause 9)", () => {
  it("absent adds no reason", () => {
    expect(ids(run(base({ hb: null })))).toEqual([]);
  });
  it("12.4 asks the centre, 12.5 passes", () => {
    expect(ids(run(base({ hb: 12.4 })))).toEqual(["hb-min"]);
    expect(run(base({ hb: 12.5 })).outcome).toBe("may_be_eligible");
    expect(run(base({ hb: 14 })).outcome).toBe("may_be_eligible");
  });
});

// [id, clause, event date that is still inside the wait, the day the wait ends, last event date that is already outside]
const TIMED_CASES: [TimedId, string, string, string, string][] = [
  ["malaria", "58", "2026-09-11", "2026-12-11", "2026-09-10"],
  ["typhoid", "59", "2025-12-11", "2026-12-11", "2025-12-10"],
  ["dengue", "60", "2026-06-11", "2026-12-11", "2026-06-10"],
  ["tuberculosis", "62", "2024-12-11", "2026-12-11", "2024-12-10"],
  ["major-surgery", "24", "2025-12-11", "2026-12-11", "2025-12-10"],
  ["minor-surgery", "25", "2026-06-11", "2026-12-11", "2026-06-10"],
  ["transfusion", "26", "2025-12-11", "2026-12-11", "2025-12-10"],
  ["delivery", "15", "2025-12-11", "2026-12-11", "2025-12-10"],
  ["abortion", "16", "2026-06-11", "2026-12-11", "2026-06-10"],
  ["vaccine-non-live", "79", "2026-11-27", "2026-12-11", "2026-11-26"],
  ["vaccine-live", "80", "2026-11-13", "2026-12-11", "2026-11-12"],
  ["vaccine-rabies", "82", "2025-12-11", "2026-12-11", "2025-12-10"],
  ["antibiotics", "92", "2026-11-27", "2026-12-11", "2026-11-26"],
];

describe("timed deferrals (clauses 15, 16, 17, 24, 25, 26, 58 to 62, 79, 80, 82, 92)", () => {
  it.each(TIMED_CASES)("%s (clause %s): inside the wait asks the centre, on the end date passes", (id, clause, inside, end, outside) => {
    const sex: Sex = TIMED[id].femaleOnly ? "female" : "male";
    const set = (date: string) => base({ timed: { ...base().timed, [id]: { answer: "yes", date } } }, sex);
    const r = run(set(inside));
    expect(ids(r)).toEqual([id]);
    expect(r.nextEligibleDate).toBe(end);
    expect(RULES.find((x) => x.id === id)?.source.clause).toBe(clause);
    const ok = run(set(outside));
    expect(ok.outcome).toBe("may_be_eligible");
    expect(ok.nextEligibleDate).toBeNull();
  });

  it("breastfeeding: yes asks the centre with no date, no passes", () => {
    const r = run(base({ timed: { ...base().timed, breastfeeding: { answer: "yes", date: null } } }, "female"));
    expect(ids(r)).toEqual(["breastfeeding"]);
    expect(r.nextEligibleDate).toBeNull();
    expect(RULES.find((x) => x.id === "breastfeeding")?.source.clause).toBe("17");
  });

  it("the next eligible date is the latest end among the interval and the deferrals still running", () => {
    const i = donor(100, "female");
    i.timed = { ...i.timed, malaria: { answer: "yes", date: "2026-09-11" }, antibiotics: { answer: "yes", date: "2026-11-27" } };
    const r = run(i);
    expect(ids(r).sort()).toEqual(["antibiotics", "interval-female", "malaria"]);
    expect(r.nextEligibleDate).toBe("2026-12-30");
    const j = base({ donated: "yes", lastDonation: addDays(TODAY, -100) }, "male");
    j.timed = { ...j.timed, malaria: { answer: "yes", date: "2026-09-11" } };
    expect(run(j).nextEligibleDate).toBe("2026-12-11");
  });

  it("a date in the future or missing is invalid input", () => {
    const i = base({ timed: { ...base().timed, malaria: { answer: "yes", date: addDays(TODAY, 1) } } });
    expect(checkInput(i, TODAY)).toContain("timed.malaria");
    expect(checkInput(base({ timed: { ...base().timed, malaria: { answer: "yes", date: null } } }), TODAY)).toContain("timed.malaria");
  });

  it("calendar months clamp to a shorter month (31 Aug + 6 months is 28 Feb)", () => {
    const i = base({ timed: { ...base().timed, dengue: { answer: "yes", date: "2026-08-31" } } });
    expect(evaluateEligibility(i, "2027-02-27").nextEligibleDate).toBe("2027-02-28");
    expect(evaluateEligibility(i, "2027-02-28").outcome).toBe("may_be_eligible");
  });

  it.each(TIMED_IDS)("'not sure' about %s asks the centre", (id) => {
    const sex: Sex = TIMED[id].femaleOnly ? "female" : "male";
    const r = run(base({ timed: { ...base().timed, [id]: { answer: "unsure", date: null } } }, sex));
    expect(r.outcome).toBe("ask_centre");
    expect(r.reasons).toEqual([{ ruleId: id, params: { answer: "unsure" } }]);
  });
});

describe("permanent deferrals (clauses 12, 46, 52, 53, 69, 73, 75, 76, 77)", () => {
  const CLAUSE: Record<string, string> = { malignancy: "76", allergic: "77", kidney: "69", autoimmune: "73", bleeding: "75", "hiv-hbv-hcv": "12, 46, 52, 53" };
  it.each(PERMANENT_IDS)("%s: ticked asks the centre, 'not sure' asks the centre, none passes", (id) => {
    const set = (a: Tri) => base({ permanent: { ...base().permanent, [id]: a } });
    expect(ids(run(set("yes")))).toEqual([id]);
    expect(run(set("unsure")).reasons).toEqual([{ ruleId: id, params: { answer: "unsure" } }]);
    expect(run(set("no")).outcome).toBe("may_be_eligible");
    expect(RULES.find((x) => x.id === id)?.source.clause).toBe(CLAUSE[id]);
  });
});

describe("rule table", () => {
  it("every rule has a unique id and a source in the national standard", () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const r of RULES) {
      expect(r.source.doc).toBe("NSBC 2022");
      expect(r.source.annex).toBe("Annexure 4");
      expect(r.source.clause).toMatch(/^\d+(, \d+)*$/);
    }
  });

  it("fixed clauses match Annexure 4", () => {
    const c = (id: RuleId) => RULES.find((r) => r.id === id)?.source.clause;
    expect([c("age-min"), c("age-max"), c("age-first-time")]).toEqual(["2", "2", "2"]);
    expect([c("weight-350"), c("weight-450")]).toEqual(["3", "3"]);
    expect([c("interval-male"), c("interval-female"), c("interval-needs-sex"), c("interval-unsure")]).toEqual(["4", "4", "4", "4"]);
    expect(c("hb-min")).toBe("9");
  });

  it("periods match the standard", () => {
    const p = (id: TimedId) => `${TIMED[id].n} ${TIMED[id].unit}`;
    expect(TIMED_IDS.map(p)).toEqual([
      "3 months", "12 months", "6 months", "24 months", "12 months", "6 months", "12 months", "12 months", "6 months", "0 months", "14 days", "28 days", "12 months", "14 days",
    ]);
  });

  it("every reason produced names a rule in RULES, and every rule was exercised above", () => {
    const known = new Set(RULES.map((r) => r.id));
    for (const id of seen) expect(known.has(id)).toBe(true);
    expect([...known].filter((id) => !seen.has(id))).toEqual([]);
  });
});

describe("no network, storage or dates from the clock", () => {
  it("evaluation makes no fetch call and touches no storage", () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const ls = { getItem: vi.fn(), setItem: vi.fn() };
    vi.stubGlobal("localStorage", ls);
    vi.stubGlobal("indexedDB", { open: vi.fn() });
    run(base());
    run(donor(50, "female"));
    expect(f).not.toHaveBeenCalled();
    expect(ls.getItem).not.toHaveBeenCalled();
    expect(ls.setItem).not.toHaveBeenCalled();
  });
});

describe("constants, hub and pointers", () => {
  it("has 8 groups, 4 components and the 14 Kerala districts", () => {
    expect(BLOOD_GROUPS).toHaveLength(8);
    expect(BLOOD_COMPONENTS).toEqual(["whole_blood", "red_cells", "platelets", "plasma"]);
    expect(KERALA_DISTRICTS).toHaveLength(14);
    expect(new Set(KERALA_DISTRICTS.map((d) => d.code)).size).toBe(14);
    for (const d of KERALA_DISTRICTS) expect(d.code).toMatch(/^[a-z]+$/);
  });
  it("pointers are external, dated and include the scam report address", () => {
    expect(BLOOD_POINTERS.map((p) => p.id)).toEqual(["pol-blood", "eraktkosh", "pol-blood-report"]);
    for (const p of BLOOD_POINTERS) expect(p.accessed).toBe("2026-12-10");
    expect(BLOOD_POINTERS.find((p) => p.id === "pol-blood-report")?.url).toBe("mailto:polblood.pol@kerala.gov.in");
    expect(BLOOD_POINTERS[0].url.startsWith("https://")).toBe(true);
  });
  it("every hub item links to a blood route", () => {
    for (const i of BLOOD_HUB_ITEMS) expect(i.href).toMatch(/^\/blood\//);
  });
});

const plain = (v: TranslatedMessageValue) => ("text" in v ? v.text : v.other);

describe("wording", () => {
  const en = Object.entries(blood.en).flatMap(([k, v]) => (typeof v === "string" ? [[k, v] as const] : [[k, v.one] as const, [k, v.other] as const]));
  const all = (["en", "ml", "hi"] as const).flatMap((l) =>
    Object.entries(blood[l]).flatMap(([k, v]) => {
      const s = typeof v === "string" ? [v] : "text" in v ? [v.text] : [v.one, v.other];
      return s.map((x) => [`${l}:${k}`, x] as const);
    }),
  );

  it("never says fit, safe or 'you are eligible' in English", () => {
    for (const [k, v] of en) {
      expect(v, k).not.toMatch(/\b(fit|fitness|safe|safely|safety)\b/i);
      expect(v, k).not.toMatch(/you are eligible|you're eligible|you are fit/i);
    }
  });
  it("never interprets haemoglobin and never mentions rewards", () => {
    for (const [k, v] of en) {
      expect(v, k).not.toMatch(/\b(low|normal|high|healthy)\b/i);
      expect(v, k).not.toMatch(/reward|gift|discount|prize|bonus|incentive|cash/i);
    }
  });
  it("has no em dash in any language", () => {
    for (const [k, v] of all) expect(v, k).not.toContain("—");
  });
  it("outcome words are only 'may be eligible' and 'ask the blood centre'", () => {
    expect(blood.en["blood.outcome.may"]).toBe("You may be eligible");
    expect(blood.en["blood.outcome.ask"]).toBe("Ask the blood centre");
  });
  it("the closing line is present in en, ml and hi, flagged for review", () => {
    expect(blood.en["blood.centreDecides"]).toBe("The blood centre decides.");
    for (const l of ["ml", "hi"] as const) {
      expect(plain(blood[l]["blood.centreDecides"]).trim().length).toBeGreaterThan(0);
      expect(blood[l]["blood.centreDecides"].reviewed).toBe(false);
    }
  });
  it("ml and hi entries ship unreviewed", () => {
    for (const l of ["ml", "hi"] as const) for (const v of Object.values(blood[l])) expect(v.reviewed).toBe(false);
  });
  it("is registered in the merged catalog", () => {
    expect(MESSAGES.en["blood.centreDecides"]).toBe("The blood centre decides.");
  });
});

describe("result view", () => {
  const view = (r: EligibilityResult, locale: "en-IN" | "ml-IN" | "hi-IN") => {
    const t = createT(locale);
    return { t, lines: resultLines(r, t, locale), markup: renderToStaticMarkup(createElement(ResultCard, { result: r, t, locale })) };
  };
  const results = () => [run(base()), run(donor(100, "female")), run(base({ age: 17, weightKg: 40 })), evaluateEligibility(emptyInput(), TODAY)];

  it("ends with 'The blood centre decides.' on every result, in en, ml and hi", () => {
    for (const r of results()) {
      for (const l of ["en-IN", "ml-IN", "hi-IN"] as const) {
        const v = view(r, l);
        expect(v.lines.decides).toBe(createT(l)("blood.centreDecides"));
        expect(v.markup).toContain(v.lines.decides);
        expect(v.lines.all[v.lines.all.length - 1]).toBe(v.lines.decides);
      }
    }
    expect(view(results()[0], "en-IN").lines.decides).toBe("The blood centre decides.");
  });

  it("is announced politely, shows each reason with its citation and the next date", () => {
    const v = view(run(donor(100, "female")), "en-IN");
    expect(v.markup).toContain('aria-live="polite"');
    expect(v.lines.reasons).toHaveLength(1);
    expect(v.lines.sources).toHaveLength(1);
    expect(v.lines.sources[0]).toContain("National Standards for Blood Centres 2022, Annexure 4, clause 4");
    expect(v.lines.next).toContain("30 Dec 2026");
    expect(v.lines.heading).toBe("Ask the blood centre");
  });

  it("keeps citations and the centre's checks in collapsed details, not in the always-visible lines", () => {
    const v = view(run(donor(100, "female")), "en-IN");
    const details = v.markup.match(/<details[\s\S]*?<\/details>/g) ?? [];
    expect(details).toHaveLength(2);
    expect(details.every((d) => !d.includes(" open"))).toBe(true);
    expect(details[0]).toContain(v.lines.sources[0]);
    expect(details[1]).toContain(v.lines.checks);
    expect(v.markup.indexOf(v.lines.decides)).toBeLessThan(v.markup.indexOf("<details"));
    expect(v.lines.all.join(" ")).not.toContain("Annexure");
  });

  it("the spoken text is exactly the visible text", () => {
    const v = view(run(donor(100, "female")), "en-IN");
    expect(v.lines.spoken).toBe(v.lines.all.join(" "));
    for (const line of v.lines.all) expect(v.markup).toContain(line.replace(/&/g, "&amp;").replace(/'/g, "&#x27;"));
  });
});

describe("one-question-per-screen form to input", () => {
  const form = (groups: Parameters<typeof toInput>[0]["groups"]) => ({ ...blank(), sex: "male" as const, age: "30", donated: "no" as const, weight: "70", volume: "350" as const, groups });
  const none = { none: true, unsure: false, yes: {} };
  const allNone = { illness: none, procedures: none, longterm: none };

  it("'None of these' on every list may be eligible", () => {
    const i = toInput(form(allNone));
    expect(checkInput(i, TODAY)).toEqual([]);
    expect(evaluateEligibility(i, TODAY).outcome).toBe("may_be_eligible");
  });
  it("an unanswered list is invalid, never silently 'no'", () => {
    const i = toInput(form({ illness: none, procedures: none }));
    expect(checkInput(i, TODAY)).toContain("permanent.malignancy");
  });
  it("a ticked item needs its date and then defers; the other items on that list count as no", () => {
    const g = (date: string) => form({ ...allNone, illness: { none: false, unsure: false, yes: { malaria: date } } });
    expect(checkInput(toInput(g("")), TODAY)).toContain("timed.malaria");
    const r = evaluateEligibility(toInput(g("2026-09-11")), TODAY);
    expect(r.reasons.map((x) => x.ruleId)).toEqual(["malaria"]);
  });
  it("'Not sure' on a list asks the centre for every item not ticked", () => {
    const r = evaluateEligibility(toInput(form({ ...allNone, longterm: { none: false, unsure: true, yes: {} } })), TODAY);
    expect(r.outcome).toBe("ask_centre");
    expect(r.reasons.map((x) => x.ruleId).sort()).toEqual([...PERMANENT_IDS].sort());
  });
  it("women-only list is skipped for men and required otherwise", () => {
    expect(checkInput(toInput(form(allNone)), TODAY)).toEqual([]);
    expect(checkInput(toInput({ ...form(allNone), sex: "female" }), TODAY)).toContain("timed.delivery");
  });
});
