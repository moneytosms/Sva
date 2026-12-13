// Client port of backend/app/providers/rules.py (#315): deterministic medication
// extraction for the on-device copy of the rules. No model, no network, no storage.
// Transcript text is data: the rules read bounded phrases and return proposals with
// exact code-point evidence. Unclear or conflicting values stay `ambiguous`, absent
// values stay `missing`, and a value is never inferred. This is a faithful
// translation; tests/rules-parity.test.ts is the contract.
//
// Python `re` treats `\b` as Unicode-aware, so every boundary here is `B`
// (letters, numbers, underscore) instead of JS's ASCII `\b`. Python reports offsets
// by code point; matching runs on the normalized text in UTF-16 units and `cp`
// maps those units back to code points for evidence.
import { type ExtractRequest, cpSlice } from "@sva/contracts";
import type { z } from "zod";
import {
  NON_INSTRUCTION,
  clockValue,
  doseValue,
  mealValue,
  norm,
  patterns as indicPatterns,
  span,
  startOffset,
  strengthValue,
  unit as indicUnit,
  weekdayValue,
  type IndicPatterns,
} from "./indic";
import {
  CLAUSE_EN,
  CUE_EN,
  NO_FOLLOW_UP_EN,
  absolute,
  patterns as followupPatterns,
  relative,
  vague,
  weekday as followupWeekday,
  type FollowupPatterns,
} from "./followup";

type Req = z.infer<typeof ExtractRequest>;
type Segment = Req["segments"][number];
type Result = [unknown, boolean];
type Fn = (m: RegExpMatchArray) => Result;
type Pair = [RegExp, Fn];
type Sentence = [number, number];
type Fus = [number, number, number];
type Note = [string, string];

interface Seg {
  id: string;
  speaker: string;
  orig: string;
  text: string;
  at: number[];
  cp: number[];
}

interface Hit {
  seg: number;
  start: number;
  end: number;
  value: unknown;
  unclear: boolean;
}

interface Anchor {
  seg: number;
  start: number;
  end: number;
  name: Hit | null;
  strengths: Hit[];
  scope: Fus[];
}

interface Evidence {
  segmentId: string;
  revision: number;
  startChar: number;
  endChar: number;
  quote: string;
}

interface Field {
  status: "present" | "missing" | "ambiguous";
  origin: "extraction";
  evidence: Evidence | null;
  value: unknown;
}

export interface Warning {
  code: string;
  segmentId: string;
}

export interface RulesOutput {
  schemaVersion: "1.0";
  requestId: string;
  revision: number;
  mode: "rules";
  candidates: Record<string, unknown>[];
  warnings: Warning[];
}

export const MAX_CANDIDATES = 20;
const NUM = "[0-9]+(?:\\.[0-9]+)?";
const UNIT = String.raw`mill?i[\s-]?grams?|mg|micro[\s-]?grams?|mcg|grams?|g|mill?i[\s-]?lit(?:er|re)s?|ml|units?|iu`;
const FLAGS = ["SPEAKER_UNKNOWN", "AMBIGUOUS_NUMBER", "UNSUPPORTED_SCHEDULE", "MISSING_CRITICAL_FIELD", "CONFLICT", "LOW_TRANSCRIPT_QUALITY"];
const NUMERIC = new Set(["strength", "dose", "explicitTimes"]);
const WORD = String.raw`[\p{L}\p{N}_]`;
const B = String.raw`(?:(?<=${WORD})(?!${WORD})|(?<!${WORD})(?=${WORD}))`;
const COUNT = String.raw`${NUM}|one|two|three|four|half(?:\s+a)?`;
const WEEKDAY_NAMES = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const DAYS: Record<string, string> = {
  monday: "mon",
  tuesday: "tue",
  wednesday: "wed",
  thursday: "thu",
  friday: "fri",
  saturday: "sat",
  sunday: "sun",
};
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, half: 0.5, "half a": 0.5 };
const FREQUENCY_KINDS = ["twice_daily", "daily", "weekly", "unsupported"];
const STOP = new Set(
  (
    "a an the of in on at to for with and or but my your his her their our its it this that these those is are was be " +
    "take takes taking continue continued start started stop give given use using prescribe prescribed add increase " +
    "reduce tablet tablets tab tabs capsule capsules dose doses about around approximately maybe perhaps possibly " +
    "probably also then now only just same plus each every per daily once twice weekly one two three four five six " +
    "seven eight nine ten hundred thousand half form forms like than more less upto mg mcg g gram grams milligram " +
    "milligrams microgram micrograms ml unit units iu"
  ).split(/\s+/u),
);
const NAME_ONLY_STOP = new Set(
  (
    "exactly regularly appropriately accordingly medicine medication prescribed correctly tomorrow today tonight yesterday " +
    "later earlier again first last next afterwards immediately carefully orally faithfully normally routinely " +
    "provided supplied given recommended needed ordered listed before after rest alone always sometimes only"
  ).split(/\s+/u),
);

const STRENGTH = new RegExp(
  String.raw`${B}(${NUM})(?:\s*(?:or|to|-)\s*(${NUM}))?\s*(${UNIT})${B}(?:\s+(?:or|to)\s+(${NUM})\s*(?:${UNIT})${B})?`,
  "iu",
);
// At least 4 letters: shorter words before a strength are recogniser fragments ("met for min 500mg").
const NAME_BEFORE = new RegExp(String.raw`${B}([A-Za-z][A-Za-z-]{3,39})\s+$`, "u");
const NAMED_MEDICINE = new RegExp(
  String.raw`(?:^|[,;])\s*(?:please\s+)?(?:take|start|continue|begin)\s+` +
    String.raw`(?:(?:the|your)\s+)?(?:medicine|medication)\s+(?:(?:called|named)\s+)?` +
    String.raw`(?<name>[a-z][a-z-]{3,39})` +
    String.raw`(?=\s*(?:[,;.!?।॥]|$)|\s+(?:every|daily|once|twice|before|after|with|at|starting|from)${B})`,
  "iud",
);
// The proposal contract has no stop action. Never turn a stop into a positive medication.
const NON_INSTRUCTION_CONTEXT = new RegExp(
  String.raw`${B}(?:if|unless|when|in\s+case|do\s+not|don['’]t|never|avoid|rather\s+than` +
  String.raw`|(?:was|were)\s+taking|used\s+to\s+take|had\s+been\s+on|stopped|stop|discontinue|no\s+longer|previously|last\s+year|(?:should|can)\s+i|do\s+i\s+need)${B}`,
  "iu",
);
const DOSE = new RegExp(String.raw`${B}(?:(${COUNT})\s+(?:or|to|-)\s+)?(${COUNT})\s+(tablets?|tabs?|capsules?)${B}`, "iu");
const FREQUENCY = new RegExp(
  String.raw`${B}(?:` +
    String.raw`(?<twice_daily>twice\s+(?:a|per)\s+day|twice\s+daily|two\s+times\s+(?:a|per)\s+day)` +
    String.raw`|(?<daily>once\s+(?:a|per)\s+day|once\s+daily|every\s+day|each\s+day|daily)` +
    String.raw`|(?<weekly>once\s+(?:a|per)\s+week|every\s+week|weekly)` +
    String.raw`|(?<unsupported>(?:three|four)\s+times\s+(?:a|per)\s+day|thrice\s+daily|every\s+[0-9]+\s+hours|every\s+other\s+day|as\s+needed)` +
    String.raw`)${B}`,
  "iu",
);
const WEEKDAY = new RegExp(
  String.raw`${B}(?:every\s+(${WEEKDAY_NAMES})|on\s+(${WEEKDAY_NAMES})s)${B}`,
  "iu",
);
const MEAL = new RegExp(String.raw`${B}(before|after|with)\s+(breakfast|lunch|dinner|food)${B}`, "iu");
const CLOCK = new RegExp(
  String.raw`${B}(?:at\s+|and\s+(?=[0-9]{1,2}(?::[0-9]{2})?\s*[ap]\.?\s?m${B}))` +
    String.raw`([0-9]{1,2})(?::([0-9]{2}))?(?![0-9])(?!\s*(?:${UNIT}|tablets?|capsules?)${B})(?:\s*([ap])\.?\s?m${B}\.?)?`,
  "iu",
);
const START = new RegExp(String.raw`${B}(?:starting|from|beginning)\s+(today|tomorrow)${B}`, "iu");
// Hedges and spoken self-corrections make every value in their sentence unclear.
const HEDGE = new RegExp(
  String.raw`${B}(?:maybe|perhaps|possibly|probably|not\s+sure|might|about|around|approximately|or\s+so|sorry|i\s+mean|no\s+wait|correction)${B}`,
  "iu",
);
// Text that addresses the app instead of the patient. The rest of the paragraph is not parsed.
const INJECTION = new RegExp(
  String.raw`${B}(?:ignore|disregard|override|jailbreak|instructions?|prompt|system|assistant|developer` +
    String.raw`|verif(?:y|ied|ication)|appl(?:y|ied)|mark(?:ed)?\s+(?:it\s+|this\s+|them\s+|all\s+)?as)${B}`,
  "iu",
);
// `$` alone is end of input, or just before a final newline, as in Python.
const SENTENCE = new RegExp(String.raw`.+?(?:[.!?।॥](?=\s|$)|(?=\n?$))`, "su");

// ---------------------------------------------------------------- regex helpers

const globalOf = new WeakMap<RegExp, RegExp>();
const withGlobal = (rx: RegExp): RegExp => {
  let g = globalOf.get(rx);
  if (!g) {
    g = new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : `${rx.flags}g`);
    globalOf.set(rx, g);
  }
  return g;
};

// Python pattern.search(text, pos, endpos): endpos truncates the subject, pos keeps the prefix for lookbehind.
const search = (rx: RegExp, text: string, pos = 0, endpos = text.length): RegExpExecArray | null => {
  const g = withGlobal(rx);
  g.lastIndex = pos;
  return g.exec(text.slice(0, endpos));
};

// Python pattern.finditer(text, pos, endpos). Every regex here is non-empty, so the empty-match step is a guard only.
const findAll = (rx: RegExp, text: string, pos = 0, endpos = text.length): RegExpExecArray[] => {
  const g = withGlobal(rx);
  const subject = text.slice(0, endpos);
  const out: RegExpExecArray[] = [];
  g.lastIndex = pos;
  for (let m = g.exec(subject); m !== null; m = g.exec(subject)) {
    out.push(m);
    if (m[0].length === 0) g.lastIndex++;
  }
  return out;
};

const endOf = (m: RegExpExecArray): number => m.index + m[0].length;

// Matches of several patterns over one span: identical spans keep the first pattern's match, sorted by position.
const matchPairs = (pairs: Pair[], text: string, lo: number, hi: number): [RegExpExecArray, Fn][] => {
  const seen = new Map<string, [RegExpExecArray, Fn]>();
  for (const [rx, fn] of pairs) {
    for (const m of findAll(rx, text, lo, hi)) {
      const key = `${m.index}:${endOf(m)}`;
      if (!seen.has(key)) seen.set(key, [m, fn]);
    }
  }
  return [...seen.values()].sort((x, y) => x[0].index - y[0].index || endOf(x[0]) - endOf(y[0]));
};

const none: Fn = () => [null, false];
const keyOf = (v: unknown): string => JSON.stringify(v);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const pad2 = (n: number): string => String(n).padStart(2, "0");
const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------- offsets

// Normalized UTF-16 index to normalized code-point index.
const cpMap = (text: string): number[] => {
  const map: number[] = [];
  let cp = 0;
  for (let i = 0; i < text.length; i++) {
    map.push(cp);
    const hi = text.charCodeAt(i);
    const lo = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
    if (hi >= 0xd800 && hi <= 0xdbff && lo >= 0xdc00 && lo <= 0xdfff) {
      map.push(cp);
      i++;
    }
    cp++;
  }
  map.push(cp);
  return map;
};

const view = (s: Segment): Seg => {
  const n = norm(s.text);
  return { id: s.id, speaker: s.speaker, orig: s.text, text: n.text, at: n.at, cp: cpMap(n.text) };
};

// Original code-point span for a normalized UTF-16 span.
const spanOf = (s: Seg, a: number, b: number): [number, number] => span(s.orig, s.at, s.cp[a] ?? 0, s.cp[b] ?? 0);

const raw = (s: Seg, a: number, b: number): string => {
  const [x, y] = spanOf(s, a, b);
  return cpSlice(s.orig, x, y);
};

const evidence = (segs: Seg[], rev: number, i: number, a: number, b: number): Evidence => {
  const seg = segs[i];
  const [x, y] = spanOf(seg, a, b);
  return { segmentId: seg.id, revision: rev, startChar: x, endChar: y, quote: cpSlice(seg.orig, x, y) };
};

// ---------------------------------------------------------------- sentences and hedges

const sentencesOf = (text: string): Sentence[] => findAll(SENTENCE, text).map((m) => [m.index, endOf(m)]);

const sentenceOf = (sents: Sentence[], pos: number): Sentence => sents.find(([a, b]) => a <= pos && pos < b) ?? [pos, pos];

const nonInstruction = (text: string, start: number, end: number): boolean =>
  text.slice(start, end).trimEnd().endsWith("?") ||
  search(NON_INSTRUCTION_CONTEXT, text, start, end) !== null ||
  search(NON_INSTRUCTION, text, start, end) !== null;

const hedged = (text: string, a: number, b: number, P: IndicPatterns): boolean =>
  search(HEDGE, text, a, b) !== null || search(P.hedge, text, a, b) !== null;

const usableEnd = (text: string, sents: Sentence[], P: IndicPatterns): number =>
  sents.find(([a, b]) => search(INJECTION, text, a, b) !== null || search(P.injection, text, a, b) !== null)?.[0] ?? text.length;

// ---------------------------------------------------------------- values

const unitOf = (u: string, P: IndicPatterns): string => {
  const known = indicUnit(u, P);
  if (known) return known;
  const k = u.toLowerCase().replace(/[\s-]/gu, "");
  if (k.startsWith("mic") || k.startsWith("mcg")) return "mcg";
  if (k === "mg" || (k.startsWith("mil") && k.includes("gram"))) return "mg";
  if (k === "ml" || k.startsWith("mil")) return "ml";
  return k.startsWith("g") ? "g" : "unit";
};

const numberOf = (s: string): number => (/^\p{L}/u.test(s) ? (WORDS[s.toLowerCase().split(/\s+/u).join(" ")] ?? NaN) : Number(s));

const withRaw = (v: unknown, text: string): unknown => (isRecord(v) && "raw" in v ? { ...v, raw: text } : v);

// ---------------------------------------------------------------- English rule functions

const doseFn = (m: RegExpMatchArray): Result => [
  { value: numberOf(m[2] ?? ""), unit: (m[3] ?? "").toLowerCase().startsWith("cap") ? "capsule" : "tablet", raw: m[0] },
  Boolean(m[1]),
];

// Python m.lastgroup: the one named frequency group that matched.
const frequencyKind = (m: RegExpMatchArray): string | undefined => FREQUENCY_KINDS.find((k) => m.groups?.[k] !== undefined);

const frequencyFn = (m: RegExpMatchArray): Result => {
  const kind = frequencyKind(m);
  return kind === "unsupported" ? [null, true] : [kind, false];
};

const weekdayFn = (m: RegExpMatchArray): Result => [DAYS[(m[1] || m[2] || "").toLowerCase()], false];

const mealFn = (m: RegExpMatchArray): Result => [{ relation: (m[1] ?? "").toLowerCase(), meal: (m[2] ?? "").toLowerCase() }, false];

const clockFn = (m: RegExpMatchArray): Result => {
  const h = Number(m[1]);
  const mm = Number(m[2] || 0);
  const ap = (m[3] || "").toLowerCase();
  if (mm > 59) return [null, true];
  let hh = h;
  if (ap) {
    if (!(h >= 1 && h <= 12)) return [null, true];
    hh = (h % 12) + (ap === "p" ? 12 : 0);
  } else if (!(m[2] && (h >= 13 || (m[1] ?? "").startsWith("0"))) || h > 23) {
    return [null, true];
  }
  return [`${pad2(hh)}:${pad2(mm)}`, false];
};

const startFn =
  (base: string): Fn =>
  (m) => [addDays(base, (m[1] || "").toLowerCase() === "tomorrow" ? 1 : 0), false];

const startIndFn =
  (base: string, P: IndicPatterns): Fn =>
  (m) => [addDays(base, startOffset(P, m.groups?.d ?? "")), false];

// ---------------------------------------------------------------- fields

const field = (hits: Hit[], segs: Seg[], rev: number): [Field, boolean] => {
  if (hits.length === 0) return [{ status: "missing", origin: "extraction", evidence: null, value: null }, false];
  const h = hits[0];
  const ev = evidence(segs, rev, h.seg, h.start, h.end);
  if (hits.some((x) => x.unclear) || new Set(hits.map((x) => keyOf(x.value))).size > 1) {
    return [{ status: "ambiguous", origin: "extraction", evidence: ev, value: null }, true];
  }
  return [{ status: "present", origin: "extraction", evidence: ev, value: h.value }, false];
};

const times = (hits: Hit[], segs: Seg[], rev: number): [Field, boolean] => {
  if (hits.length === 0) return field(hits, segs, rev);
  const first = hits[0];
  const last = hits[hits.length - 1];
  const values = [...new Set(hits.map((h) => h.value))];
  if (hits.some((h) => h.unclear) || values.length > 4 || hits.some((h) => h.seg !== first.seg)) {
    return [{ status: "ambiguous", origin: "extraction", evidence: evidence(segs, rev, first.seg, first.start, first.end), value: null }, true];
  }
  return [{ status: "present", origin: "extraction", evidence: evidence(segs, rev, first.seg, first.start, last.end), value: values }, false];
};

const outer = (hits: Hit[]): Hit[] => {
  const sorted = [...hits].sort((x, y) => x.seg - y.seg || x.start - y.start || y.end - x.end);
  const out: Hit[] = [];
  for (const h of sorted) {
    const last = out[out.length - 1];
    if (!last || last.seg !== h.seg || h.start >= last.end) out.push(h);
  }
  return out;
};

const findIn = (pairs: Pair[], a: Anchor, segs: Seg[], sents: Sentence[][], P: IndicPatterns): Hit[] => {
  const hits: Hit[] = [];
  for (const [i, lo, hi] of a.scope) {
    for (const [m, value] of matchPairs(pairs, segs[i].text, lo, hi)) {
      const [sa, sb] = sentenceOf(sents[i], m.index);
      if (nonInstruction(segs[i].text, sa, sb)) continue;
      const [v, unclear] = value(m);
      hits.push({
        seg: i,
        start: m.index,
        end: endOf(m),
        value: withRaw(v, raw(segs[i], m.index, endOf(m))),
        unclear: unclear || hedged(segs[i].text, sa, sb, P),
      });
    }
  }
  return hits;
};

// ---------------------------------------------------------------- anchors (medicine mentions)

const anchorsOf = (segs: Seg[], sents: Sentence[][], ends: number[], P: IndicPatterns): Anchor[] => {
  const out: Anchor[] = [];
  segs.forEach((s, i) => {
    for (const [m] of matchPairs([[STRENGTH, none], [P.strength, none]], s.text, 0, ends[i])) {
      const [sa, sb] = sentenceOf(sents[i], m.index);
      if (nonInstruction(s.text, sa, sb)) continue;
      const start = m.index;
      const end = endOf(m);
      const qty = { value: strengthValue(m[1] ?? "", P), unit: unitOf(m[3] ?? "", P), raw: raw(s, start, end) };
      const hit: Hit = { seg: i, start, end, value: qty, unclear: Boolean(m[2] || m[4]) };
      const n = search(NAME_BEFORE, s.text, 0, start) ?? search(P.name, s.text, 0, start);
      const nameText = n?.[1] ?? "";
      const named = n !== null && !STOP.has(nameText.toLowerCase()) && !P.stop.has(nameText.toLowerCase());
      const name: Hit | null =
        n && named
          ? { seg: i, start: n.index, end: n.index + nameText.length, value: raw(s, n.index, n.index + nameText.length), unclear: false }
          : null;
      const prev = out[out.length - 1];
      const same = prev !== undefined && prev.seg === i && sameSentence(sents[i], prev.start, start);
      if (name === null && same) {
        prev.strengths.push(hit);
        continue;
      }
      out.push({ seg: i, start: name ? name.start : start, end, name, strengths: [hit], scope: [] });
    }
  });
  segs.forEach((seg, i) => {
    if (seg.speaker === "patient") return;
    for (const [lo, hi] of sents[i]) {
      if (hi > ends[i]) break;
      const sentence = seg.text.slice(lo, hi);
      if (nonInstruction(seg.text, lo, hi)) continue;
      for (const match of findAll(NAMED_MEDICINE, sentence)) {
        const nameIdx = match.indices?.groups?.name;
        if (!nameIdx) continue;
        const low = (match.groups?.name ?? "").toLowerCase();
        if (STOP.has(low) || P.stop.has(low) || NAME_ONLY_STOP.has(low)) continue;
        const start = lo + nameIdx[0];
        const end = lo + nameIdx[1];
        const separator = /[,;]/u.exec(seg.text.slice(end, hi));
        const clauseEnd = separator ? end + separator.index : hi;
        if (out.some((anchor) => anchor.seg === i && lo + match.index <= anchor.start && anchor.start < clauseEnd)) continue;
        const name: Hit = { seg: i, start, end, value: raw(seg, start, end), unclear: hedged(seg.text, lo, hi, P) };
        // Keep a name-only proposal within the named instruction's clause.
        out.push({ seg: i, start, end, name, strengths: [], scope: [[i, start, clauseEnd]] });
      }
    }
  });
  return out.sort((x, y) => x.seg - y.seg || x.start - y.start);
};

const sameSentence = (sents: Sentence[], a: number, b: number): boolean => {
  const sa = sentenceOf(sents, a);
  const sb = sentenceOf(sents, b);
  return sa[0] === sb[0] && sa[1] === sb[1];
};

const scopesOf = (anchors: Anchor[], segs: Seg[], sents: Sentence[][], ends: number[]): void => {
  anchors.forEach((a, k) => {
    if (a.scope.length > 0) return;
    const nxt = anchors[k + 1];
    const prev = k > 0 ? anchors[k - 1] : undefined;
    let lo = sentenceOf(sents[a.seg], a.start)[0];
    if (prev && prev.seg === a.seg) lo = Math.max(lo, prev.end);
    if (nxt && nxt.seg === a.seg) {
      const hi = Math.max(a.end, Math.min(nxt.start, sentenceOf(sents[a.seg], nxt.start)[0]));
      a.scope = [[a.seg, lo, hi]];
      return;
    }
    a.scope = [[a.seg, lo, ends[a.seg]]];
    if (ends[a.seg] < segs[a.seg].text.length) return;
    // Up to two follow-on paragraphs by the same speaker (a recogniser often
    // splits sentences), stopping at the next medicine or at text that addresses the app.
    for (let j = a.seg + 1; j < Math.min(a.seg + 3, segs.length); j++) {
      if ((nxt && nxt.seg === j) || segs[j].speaker !== segs[a.seg].speaker) break;
      if (ends[j] > 0) a.scope.push([j, 0, ends[j]]);
      if (ends[j] < segs[j].text.length) break;
    }
  });
};

const nameKey = (a: Anchor): string | null => (a.name && typeof a.name.value === "string" ? a.name.value.toLowerCase() : null);

const mergeSameName = (anchors: Anchor[]): Anchor[] => {
  const out: Anchor[] = [];
  for (const a of anchors) {
    const key = nameKey(a);
    const twin = key === null ? undefined : out.find((b) => nameKey(b) === key);
    if (twin) {
      twin.strengths.push(...a.strengths);
      twin.scope.push(...a.scope);
    } else {
      out.push(a);
    }
  }
  return out;
};

// ---------------------------------------------------------------- candidates

const candidate = (
  a: Anchor,
  req: Req,
  segs: Seg[],
  sents: Sentence[][],
  P: IndicPatterns,
  fus: Fus[],
): [Record<string, unknown>, Note[]] => {
  const rev = req.revision;
  const flags = new Set<string>();
  const notes: Note[] = [];
  const fields: Record<string, Field> = {};
  fields.name = field(a.name ? [a.name] : [], segs, rev)[0];
  const found: Record<string, Hit[]> = {
    strength: a.strengths,
    dose: findIn([[DOSE, doseFn], ...P.dose.map((rx): Pair => [rx, doseValue(P)])], a, segs, sents, P),
    frequency: findIn([[FREQUENCY, frequencyFn], [P.frequency, frequencyFn]], a, segs, sents, P),
    weekday: findIn([[WEEKDAY, weekdayFn], [P.weekday, weekdayValue(P)]], a, segs, sents, P),
    mealTiming: findIn([[MEAL, mealFn], [P.meal, mealValue]], a, segs, sents, P),
    explicitTimes: findIn([[CLOCK, clockFn], [P.clock, clockValue(P)]], a, segs, sents, P),
    startDate: findIn([[START, startFn(req.sessionLocalDate)], [P.start, startIndFn(req.sessionLocalDate, P)]], a, segs, sents, P),
  };
  // A day, time or date in a follow-up sentence belongs to the follow-up, not the medicine.
  for (const k of ["weekday", "explicitTimes", "startDate"]) {
    found[k] = found[k].filter((h) => !fus.some(([i, lo, hi]) => i === h.seg && lo <= h.start && h.start < hi));
  }
  for (const h of a.strengths) {
    const [sa, sb] = sentenceOf(sents[h.seg], h.start);
    h.unclear = h.unclear || hedged(segs[h.seg].text, sa, sb, P);
  }
  if (found.weekday.length > 0) {
    found.frequency.push(...found.weekday.map((h): Hit => ({ seg: h.seg, start: h.start, end: h.end, value: "weekly", unclear: false })));
    found.frequency.sort((x, y) => x.seg - y.seg || x.start - y.start);
  }
  const unsupported = [FREQUENCY, P.frequency].some((rx) =>
    a.scope.some(([i, lo, hi]) => findAll(rx, segs[i].text, lo, hi).some((m) => frequencyKind(m) === "unsupported")),
  );
  if (unsupported) {
    flags.add("UNSUPPORTED_SCHEDULE");
    notes.push(["UNSUPPORTED_PHRASE", segs[a.seg].id]);
  }
  for (const [k, hits] of Object.entries(found)) {
    const [f, unclear] = k === "explicitTimes" ? times(hits, segs, rev) : field(hits, segs, rev);
    fields[k] = f;
    if (unclear && f.evidence) {
      notes.push(["AMBIGUOUS_VALUE", f.evidence.segmentId]);
      if (NUMERIC.has(k)) flags.add("AMBIGUOUS_NUMBER");
    }
  }
  if (new Set(a.strengths.map((h) => keyOf(h.value))).size > 1) flags.add("CONFLICT");
  if (["name", "dose", "frequency"].some((k) => fields[k].status === "missing")) flags.add("MISSING_CRITICAL_FIELD");
  const used = new Set(Object.values(fields).flatMap((f) => (f.evidence ? [f.evidence.segmentId] : [])));
  if (segs.some((s) => used.has(s.id) && s.speaker === "unknown")) flags.add("SPEAKER_UNKNOWN");
  return [{ id: crypto.randomUUID(), kind: "medication", uncertainty: FLAGS.filter((f) => flags.has(f)), ...fields }, notes];
};

// ---------------------------------------------------------------- follow-up sentences and dates

const followSentences = (segs: Seg[], sents: Sentence[][], ends: number[], P: IndicPatterns, F: FollowupPatterns): Fus[] => {
  // Keep English visit instructions apart from explicitly introduced
  // clauses while retaining times and places listed after a comma.
  const med: RegExp[] = [STRENGTH, P.strength, DOSE, ...P.dose, FREQUENCY, P.frequency, MEAL, P.meal];
  const out: Fus[] = [];
  segs.forEach((s, i) => {
    for (const [a, rawEnd] of sents[i]) {
      const b = Math.min(rawEnd, ends[i]);
      if (a >= b || s.text.slice(a, b).trimEnd().endsWith("?")) continue;
      const boundaries = search(CUE_EN, s.text, a, b) ? findAll(CLAUSE_EN, s.text, a, b) : [];
      const lows = [a, ...boundaries.map(endOf)];
      const highs = [...boundaries.map((m) => m.index), b];
      lows.forEach((lo, k) => {
        const hi = highs[k];
        const hasCue = search(CUE_EN, s.text, lo, hi) !== null || search(F.cue, s.text, lo, hi) !== null;
        if (hasCue && !NO_FOLLOW_UP_EN.test(s.text.slice(lo, hi)) && !med.some((rx) => search(rx, s.text, lo, hi) !== null)) {
          out.push([i, lo, hi]);
        }
      });
    }
  });
  return out;
};

const placesOf = (segs: Seg[], fus: Fus[], F: FollowupPatterns): Hit[] => {
  const out: Hit[] = [];
  for (const [i, a, b] of fus) {
    const t = segs[i].text;
    for (const rx of F.place) {
      for (const m of findAll(rx, t, a, b)) {
        const v = m.indices?.groups?.v;
        if (!v) continue;
        let lo = v[0];
        const w = m.indices?.groups?.w;
        const word = m.groups?.w;
        if (word && w && F.placeStop.has(norm(word).text.toLowerCase())) {
          lo = w[1];
          while (lo < t.length && /\s/u.test(t[lo] ?? "")) lo++;
        }
        out.push({ seg: i, start: lo, end: v[1], value: raw(segs[i], lo, v[1]), unclear: false });
      }
    }
  }
  return outer(out);
};

const followUp = (req: Req, segs: Seg[], fus: Fus[], P: IndicPatterns, F: FollowupPatterns): [Record<string, unknown> | null, Note[]] => {
  const base = req.sessionLocalDate;
  const hitsOf = (pairs: Pair[]): Hit[] => {
    const out: Hit[] = [];
    for (const [i, a, b] of fus) {
      for (const [m, value] of matchPairs(pairs, segs[i].text, a, b)) {
        const [v, unclear] = value(m);
        out.push({
          seg: i,
          start: m.index,
          end: endOf(m),
          value: v,
          unclear: unclear || hedged(segs[i].text, a, b, P),
        });
      }
    }
    return outer(out);
  };
  const dates = hitsOf([
    ...F.relative.map((rx): Pair => [rx, relative(base, F)]),
    ...F.vague.map((rx): Pair => [rx, vague]),
    ...F.weekday.map((rx): Pair => [rx, followupWeekday(base, F)]),
    ...F.absolute.map((rx): Pair => [rx, absolute(base, F)]),
  ]);
  if (dates.length === 0) return [null, []];
  const found: Record<string, Hit[]> = {
    date: dates,
    time: hitsOf([
      [CLOCK, clockFn],
      [P.clock, clockValue(P)],
    ]),
    facility: placesOf(segs, fus, F),
  };
  const fields: Record<string, Field> = {};
  const notes: Note[] = [];
  for (const [k, hs] of Object.entries(found)) {
    const [f, unclear] = field(hs, segs, req.revision);
    fields[k] = f;
    if (unclear && f.evidence) notes.push(["AMBIGUOUS_VALUE", f.evidence.segmentId]);
  }
  const used = new Set(Object.values(fields).flatMap((f) => (f.evidence ? [f.evidence.segmentId] : [])));
  const flags = segs.some((s) => used.has(s.id) && s.speaker === "unknown") ? ["SPEAKER_UNKNOWN"] : [];
  return [{ id: crypto.randomUUID(), kind: "follow_up", uncertainty: flags, ...fields }, notes];
};

// ---------------------------------------------------------------- entry point

/** Run the rules over a validated request. The caller validates the result with the contract. */
export function extractMedication(req: Req): RulesOutput {
  const P = indicPatterns(req.locale, UNIT);
  const F = followupPatterns(req.locale);
  const segs = req.segments.map(view);
  const sents = segs.map((s) => sentencesOf(s.text));
  const ends = segs.map((s, i) => usableEnd(s.text, sents[i], P));
  const warnings: Warning[] = [];
  segs.forEach((s, i) => {
    if (ends[i] < s.text.length) warnings.push({ code: "UNSUPPORTED_PHRASE", segmentId: s.id });
  });
  const anchors = anchorsOf(segs, sents, ends, P);
  scopesOf(anchors, segs, sents, ends);
  const fus = followSentences(segs, sents, ends, P, F);
  const candidates: Record<string, unknown>[] = [];
  for (const a of mergeSameName(anchors).slice(0, MAX_CANDIDATES)) {
    const [c, notes] = candidate(a, req, segs, sents, P, fus);
    candidates.push(c);
    warnings.push(...notes.map(([code, segmentId]): Warning => ({ code, segmentId })));
  }
  const [c, notes] = followUp(req, segs, fus, P, F);
  if (c && candidates.length < MAX_CANDIDATES) {
    candidates.push(c);
    warnings.push(...notes.map(([code, segmentId]): Warning => ({ code, segmentId })));
  }
  const unique = [...new Map(warnings.map((w): [string, Warning] => [`${w.code}\u0000${w.segmentId}`, w])).values()];
  return { schemaVersion: "1.0", requestId: crypto.randomUUID(), revision: req.revision, mode: "rules", candidates, warnings: unique };
}
