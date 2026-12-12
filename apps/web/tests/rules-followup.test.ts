import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cpLen, cpSlice } from "@sva/contracts";
import { norm, span } from "@/lib/consultation/rules/indic";
import {
  CLAUSE_EN,
  CUE_EN,
  EN_DAYS,
  EN_MONTHS,
  EN_N,
  NO_FOLLOW_UP_EN,
  absolute,
  count,
  patterns,
  plusMonths,
  relative,
  vague,
  weekday,
  type FollowupPatterns,
} from "@/lib/consultation/rules/followup";
import followUpFixtures from "./fixtures/extract-followups.json";

interface SpanMatch {
  start: number;
  end: number;
  quote: string;
  match: RegExpMatchArray;
}

function findSpans(text: string, regexes: RegExp[], group?: string): SpanMatch[] {
  const { text: nt, at } = norm(text);
  const hits: SpanMatch[] = [];
  for (const re of regexes) {
    const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
    const gRe = new RegExp(re.source, flags);
    for (const m of nt.matchAll(gRe)) {
      const idx = group && m.indices?.groups?.[group] ? m.indices.groups[group] : [m.index!, m.index! + m[0].length];
      const startCp = cpLen(nt.slice(0, idx[0]));
      const endCp = startCp + cpLen(nt.slice(idx[0], idx[1]));
      const [s, e] = span(text, at, startCp, endCp);
      hits.push({ start: s, end: e, quote: cpSlice(text, s, e), match: m });
    }
  }
  return hits;
}

function collectRegexes(p: FollowupPatterns): RegExp[] {
  return [p.cue, ...p.relative, ...p.vague, ...p.weekday, ...p.absolute, ...p.place];
}

describe("rules/followup", () => {
  it("matches Python _plus_months literals including month-end and leap years", () => {
    // Expected literals generated from Python backend/app/providers/rules_followup.py::_plus_months.
    const cases: ReadonlyArray<readonly [string, number, string | null]> = [
      ["2027-01-31", 1, null],
      ["2024-01-29", 1, "2024-02-29"],
      ["2025-01-29", 1, null],
      ["2024-02-29", 12, null],
      ["2024-02-29", 48, "2028-02-29"],
      ["2026-11-30", 1, "2026-12-30"],
      ["2026-11-30", 2, "2027-01-30"],
      ["2026-01-31", 12, "2027-01-31"],
      ["2000-01-29", 1, "2000-02-29"],
      ["2100-01-29", 1, null],
    ];
    for (const [base, months, expected] of cases) {
      expect(plusMonths(base, months)).toBe(expected);
      const [y, m, d] = base.split("-").map(Number);
      expect(plusMonths({ y, m, d }, months)).toBe(expected);
    }
  });

  it("resolves relative dates matching Python literals", () => {
    const cases: ReadonlyArray<readonly [string, string, string, string | null, boolean]> = [
      ["en-IN", "2026-11-30", "after 10 days", "2026-12-10", false],
      ["en-IN", "2026-11-30", "in about two weeks' time", "2026-12-14", false],
      ["en-IN", "2027-01-31", "in 1 month", null, true],
      ["en-IN", "2024-01-29", "after 1 month", "2024-02-29", false],
      ["en-IN", "2026-11-30", "15 days from today", "2026-12-15", false],
      ["en-IN", "2026-11-30", "after 366 days", "2027-12-01", false],
      ["en-IN", "2026-11-30", "after 367 days", null, true],
      ["en-IN", "2026-11-30", "after 2.5 days", null, true],
      ["ml-IN", "2026-11-30", "രണ്ടാഴ്ച കഴിഞ്ഞ്", "2026-12-14", false],
      ["ml-IN", "2026-11-30", "ഒരു മാസം കഴിഞ്ഞ്", "2026-12-30", false],
      ["ml-IN", "2026-11-30", "randaazhcha kazhinju", "2026-12-14", false],
      ["hi-IN", "2026-11-30", "दो हफ़्ते बाद", "2026-12-14", false],
      ["hi-IN", "2026-11-30", "10 दिन बाद", "2026-12-10", false],
      ["hi-IN", "2026-11-30", "do hafte baad", "2026-12-14", false],
    ];
    for (const [locale, base, text, expectedDate, expectedAmbig] of cases) {
      const P = patterns(locale);
      const hits = findSpans(text, P.relative);
      expect(hits).toHaveLength(1);
      expect(relative(base, P)(hits[0].match)).toEqual([expectedDate, expectedAmbig]);
    }
  });

  it("resolves weekdays matching Python literals, including when the weekday is today", () => {
    const cases: ReadonlyArray<readonly [string, string, string, string, boolean]> = [
      ["en-IN", "2026-11-30", "next Monday", "2026-12-07", false],
      ["en-IN", "2026-11-30", "next Wednesday", "2026-12-02", false],
      ["en-IN", "2026-12-06", "this coming Sunday", "2026-12-13", false],
      ["ml-IN", "2026-11-30", "അടുത്ത തിങ്കളാഴ്ച", "2026-12-07", false],
      ["hi-IN", "2026-11-30", "अगले सोमवार", "2026-12-07", false],
      ["hi-IN", "2026-11-30", "सोमवार को", "2026-12-07", false],
    ];
    for (const [locale, base, text, expectedDate, expectedAmbig] of cases) {
      const P = patterns(locale);
      const hits = findSpans(text, P.weekday);
      expect(hits).toHaveLength(1);
      expect(weekday(base, P)(hits[0].match)).toEqual([expectedDate, expectedAmbig]);
    }
  });

  it("resolves absolute dates matching Python literals", () => {
    const cases: ReadonlyArray<readonly [string, string, string, string | null, boolean]> = [
      ["en-IN", "2026-11-30", "14 December 2026", "2026-12-14", false],
      ["en-IN", "2026-11-30", "30 November", "2026-11-30", false],
      ["en-IN", "2026-11-30", "15 January", "2027-01-15", false],
      ["en-IN", "2026-11-30", "15 September", null, true],
      ["en-IN", "2026-09-01", "14 Sept", "2026-09-14", false],
      ["en-IN", "2024-02-29", "29 February", "2024-02-29", false],
      ["en-IN", "2024-03-10", "29 February", null, true],
      ["en-IN", "2025-01-10", "29 February 2025", null, true],
      ["ml-IN", "2026-11-30", "ഡിസംബർ 14-ന്", "2026-12-14", false],
      ["hi-IN", "2026-11-30", "14 दिसंबर", "2026-12-14", false],
    ];
    for (const [locale, base, text, expectedDate, expectedAmbig] of cases) {
      const P = patterns(locale);
      const hits = findSpans(text, P.absolute);
      expect(hits).toHaveLength(1);
      expect(absolute(base, P)(hits[0].match)).toEqual([expectedDate, expectedAmbig]);
    }
  });

  it("marks vague phrases ambiguous and keeps EN_MONTHS / helper tables faithful", () => {
    expect(EN_MONTHS.sept).toBe(9);
    expect(EN_MONTHS.sep).toBe(9);
    expect(EN_MONTHS.september).toBe(9);
    expect(EN_N.fifteen).toBe(15);
    expect(EN_DAYS.monday).toBe("mon");

    const en = patterns("en-IN");
    const ml = patterns("ml-IN");
    const hi = patterns("hi-IN");

    for (const [P, phrase] of [
      [en, "next week"],
      [en, "next Monday or Tuesday"],
      [en, "in a few days"],
      [en, "2 to 3 weeks"],
      [ml, "അടുത്ത ആഴ്ച"],
      [ml, "രണ്ടോ മൂന്നോ ദിവസം"],
      [hi, "अगले हफ़्ते"],
      [hi, "कुछ दिन"],
    ] as const) {
      const hits = findSpans(phrase, P.vague);
      expect(hits.length).toBeGreaterThanOrEqual(1);
      expect(vague(hits[0].match)).toEqual([null, true]);
    }

    expect(count("toString", en)).toBeNull();
    expect(count("0", en)).toBeNull();
    expect(count("366", en)).toBe(366);
    expect(count("367", en)).toBeNull();
    expect(count("2.5", en)).toBeNull();
    expect(count("പത്ത്", ml)).toBe(10);
    expect(count("दो", hi)).toBe(2);

    // Romanized words stay gated to their own locale.
    expect(findSpans("randaazhcha kazhinju", hi.relative)).toEqual([]);
    expect(findSpans("do hafte baad", ml.relative)).toEqual([]);
  });

  it("matches every follow-up phrase in extract-followups.json at the exact recorded code-point span", () => {
    for (const fx of followUpFixtures) {
      const text = fx.segments[0].text;
      const base = fx.sessionLocalDate;
      const P = patterns(fx.locale);
      const expectedDate = fx.response.candidates[0].date;
      const ev = expectedDate.evidence!;

      const dateHits = [
        ...findSpans(text, P.relative).map((h) => ({ ...h, resolved: relative(base, P)(h.match) })),
        ...findSpans(text, P.weekday).map((h) => ({ ...h, resolved: weekday(base, P)(h.match) })),
        ...findSpans(text, P.absolute).map((h) => ({ ...h, resolved: absolute(base, P)(h.match) })),
      ];

      const exactMatch = dateHits.find(
        (h) => h.start === ev.startChar && h.end === ev.endChar && h.quote === ev.quote,
      );
      expect(exactMatch, `${fx.key}: expected span [${ev.startChar}, ${ev.endChar}] "${ev.quote}"`).toBeDefined();
      expect(exactMatch!.resolved).toEqual([expectedDate.value, false]);

      // Cue matches on every fixture.
      const cueHits = [...findSpans(text, [P.cue]), ...findSpans(text, [CUE_EN])];
      expect(cueHits.length, `${fx.key}: expected a follow-up cue`).toBeGreaterThanOrEqual(1);

      // Facility evidence matches when present.
      const expectedFacility = fx.response.candidates[0].facility;
      if (expectedFacility.status === "present" && expectedFacility.evidence) {
        const fev = expectedFacility.evidence;
        const placeHits = findSpans(text, P.place, "v");
        const placeMatch = placeHits.find(
          (h) => h.start === fev.startChar && h.end === fev.endChar && h.quote === fev.quote,
        );
        expect(placeMatch, `${fx.key}: expected facility span [${fev.startChar}, ${fev.endChar}]`).toBeDefined();
      }
    }
  });

  it("sets unicode flag on every regex, memoizes patterns(), and avoids Date constructors on calendar dates", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"]) {
      const P = patterns(locale);
      expect(patterns(locale)).toBe(P);
      for (const re of [CUE_EN, CLAUSE_EN, NO_FOLLOW_UP_EN, ...collectRegexes(P)]) {
        expect(re.unicode).toBe(true);
      }
    }

    const source = readFileSync(resolve(import.meta.dirname, "../lib/consultation/rules/followup.ts"), "utf8");
    const forbidden = new RegExp(`\\bnew\\s+Date\\s*\\(`);
    expect(source).not.toMatch(forbidden);
  });
});
