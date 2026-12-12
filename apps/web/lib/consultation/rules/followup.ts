// Client port of backend/app/providers/rules_followup.py (#72, #314):
// follow-up date, cue, vague-phrase, and place extraction rules.
// Patterns run on the indic.ts normalized text; date arithmetic operates on
// plain { y, m, d } / YYYY-MM-DD calendar values with no local Date conversion.
import { COUNTS, EITHER, IND, L, NUM, R, SEP, WEEKDAYS, alt, norm } from "./indic";

export interface CalendarDate {
  y: number;
  m: number;
  d: number;
}

export type DateInput = CalendarDate | string;
export type Entry = readonly (readonly string[])[];
export type Table = Record<string, Entry>;

export const EN_N: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
};

export const EN_DAYS: Record<string, string> = {
  monday: "mon",
  tuesday: "tue",
  wednesday: "wed",
  thursday: "thu",
  friday: "fri",
  saturday: "sat",
  sunday: "sun",
};

// Copied directly from Python calendar.month_name + calendar.month_abbr + "sept"
// so Intl locale differences never drift from the backend table.
export const EN_MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
  sept: 9,
};

export const WD = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export const CUE_EN =
  /\b(?:follow[\s-]?up|come\s+back|come\s+again|return|review|revisit|see\s+(?:me|you|us)|check[\s-]?up|next\s+(?:visit|appointment))/iu;

export const CLAUSE_EN =
  /[,;]\s*(?=(?:(?:and|also|please)\s+)*(?:take\b|start\b|continue\b|(?:do\s+not|don['’]?t)\s+(?:bring|take|forget)\b|(?:the\s+)?next\s+(?:visit|appointment)\b))/iu;

export const NO_FOLLOW_UP_EN =
  /\b(?:if|unless)\b|^\s*(?:please\s+)?(?:no\s+|(?:do\s+not|don['’]?t|never)\s+|cancel\b)/iu;

export const EN_WEEKDAY_PREFIX = "(?:next|this\\s+coming|the\\s+coming|on\\s+(?:the\\s+)?coming|on)";

// Stems: a word starting with one of these asks the patient to come back.
export const CUE: Entry = [
  [
    "വീണ്ടും",
    "വരണ",
    "വരേണ്ട",
    "വരിക",
    "വരൂ",
    "കാണിക്ക",
    "ഫോളോ",
    "ചെക്കപ്പ്",
    "फिर से",
    "दोबारा",
    "दिखाइ",
    "दिखाए",
    "दिखाना",
    "आइए",
    "आइएगा",
    "आएं",
    "आना",
    "फॉलो",
    "चेकअप",
  ],
  ["phir se", "fir se", "dobara", "dikhai", "dikhana", "aaiye", "aana"],
  ["veendum", "varanam", "varenda", "kaanikk", "kanikk"],
];

export const NUMS: Table = {
  ...COUNTS,
  4: [["നാല്", "चार"], ["char", "chaar"], ["naalu", "nalu"]],
  5: [["അഞ്ച്", "पाँच", "पांच"], ["paanch", "panch"], ["anchu"]],
  6: [["ആറ്", "छह", "छः"], ["chhah", "chhe"], ["aaru"]],
  7: [["ഏഴ്", "सात"], ["saat"], ["ezhu"]],
  10: [["പത്ത്", "പത്തു", "दस"], ["das"], ["pathu"]],
  15: [["പതിനഞ്ച്", "पंद्रह"], ["pandrah"], ["pathinanchu"]],
};

export const UNITS: Table = {
  day: [["ദിവസം", "दिन", "दिनों"], ["din", "dino"], ["divasam"]],
  week: [["ആഴ്ച", "हफ़्ते", "हफ़्ता", "हफ़्तों", "सप्ताह"], ["hafte", "hafta"], ["aazhcha", "azhcha"]],
  month: [["മാസം", "महीने", "महीना", "महीनों", "माह"], ["mahine", "mahina"], ["maasam", "masam"]],
};

// Malayalam fuses a count with ആഴ്ച (week): രണ്ടാഴ്ച is "two weeks".
export const FUSED_WEEKS: Table = {
  1: [["ഒരാഴ്ച"], [], ["oraazhcha", "orazhcha"]],
  2: [["രണ്ടാഴ്ച"], [], ["randaazhcha", "randazhcha"]],
  3: [["മൂന്നാഴ്ച"], [], ["moonnaazhcha"]],
  4: [["നാലാഴ്ച"], [], ["naalaazhcha"]],
};

export const AFTER: Entry = [
  ["കഴിഞ്ഞ്", "കഴിഞ്ഞു", "കഴിഞ്ഞിട്ട്", "ശേഷം", "കഴിയുമ്പോൾ", "बाद", "के बाद", "में"],
  ["baad", "bad", "ke baad", "mein"],
  ["kazhinju", "kazhinjittu", "shesham", "sesham"],
];

export const VAGUE: Entry = [
  [
    "അടുത്ത ആഴ്ച",
    "അടുത്ത മാസം",
    "കുറച്ചു ദിവസം",
    "കുറച്ച് ദിവസം",
    "ഒന്നുരണ്ടാഴ്ച",
    "ഒന്നു രണ്ടാഴ്ച",
    "अगले हफ़्ते",
    "अगले सप्ताह",
    "अगले महीने",
    "कुछ दिन",
    "कुछ दिनों",
    "कुछ हफ़्ते",
  ],
  ["agle hafte", "agle mahine", "kuch din", "kuch dino"],
  ["adutha aazhcha", "adutha maasam", "kurachu divasam"],
];

export const NEXT: Entry = [["അടുത്ത", "अगले", "अगला"], ["agle", "agla"], ["adutha"]];

export const ON: Entry = [["को"], ["ko"], []];

export const MONTHS: Table = {
  1: [["ജനുവരി", "जनवरी"], [], []],
  2: [["ഫെബ്രുവരി", "फ़रवरी", "फरवरी"], [], []],
  3: [["മാർച്ച്", "मार्च"], [], []],
  4: [["ഏപ്രിൽ", "अप्रैल"], [], []],
  5: [["മേയ്", "മെയ്", "मई"], [], []],
  6: [["ജൂൺ", "जून"], [], []],
  7: [["ജൂലൈ", "जुलाई"], [], []],
  8: [["ഓഗസ്റ്റ്", "ആഗസ്റ്റ്", "अगस्त"], [], []],
  9: [["സെപ്റ്റംബർ", "सितंबर", "सितम्बर"], [], []],
  10: [["ഒക്ടോബർ", "अक्टूबर"], [], []],
  11: [["നവംബർ", "नवंबर", "नवम्बर"], [], []],
  12: [["ഡിസംബർ", "दिसंबर", "दिसम्बर"], [], []],
};

export const PLACE: Entry = [
  ["ആശുപത്രി", "ഹോസ്പിറ്റൽ", "ക്ലിനിക്", "अस्पताल", "हॉस्पिटल", "क्लिनिक", "दवाखाना", "डिस्पेंसरी"],
  [],
  [],
];

export const PLACE_STOP: Entry = [
  ["വീണ്ടും", "ഈ", "ആ", "फिर", "से", "को", "में", "इस", "उस", "दोबारा"],
  [],
  [],
];

const normalizeWord = (s: string): string => norm(s).text.toLowerCase();

const own = <T>(rec: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(rec, key) ? rec[key] : undefined;

const pick = (entry: Entry, locale: string): readonly string[] => [
  ...(entry[0] ?? []),
  ...(locale === "hi-IN" ? (entry[1] ?? []) : []),
  ...(locale === "ml-IN" ? (entry[2] ?? []) : []),
];

const table = (entries: Table, locale: string): Record<string, string> =>
  Object.fromEntries(
    Object.entries(entries).flatMap(([key, entry]) => pick(entry, locale).map((word) => [normalizeWord(word), key])),
  );

const numTable = (entries: Table, locale: string): Record<string, number> =>
  Object.fromEntries(
    Object.entries(entries).flatMap(([key, entry]) =>
      pick(entry, locale).map((word) => [normalizeWord(word), Number(key)]),
    ),
  );

const regex = (s: string, insensitive = true, indices = false): RegExp =>
  new RegExp(s, `${insensitive ? "i" : ""}u${indices ? "d" : ""}`);

export interface FollowupPatterns {
  nums: Record<string, number>;
  units: Record<string, string>;
  fused: Record<string, number>;
  days: Record<string, string>;
  months: Record<string, number>;
  cue: RegExp;
  relative: RegExp[];
  vague: RegExp[];
  weekday: RegExp[];
  absolute: RegExp[];
  place: RegExp[];
  placeStop: Set<string>;
}

const cache = new Map<string, FollowupPatterns>();

/** Build and cache follow-up extraction regexes and lookup tables for a locale. */
export function patterns(locale: string): FollowupPatterns {
  const cached = cache.get(locale);
  if (cached) return cached;

  const p = (e: Entry) => alt(pick(e, locale));
  const nums = numTable(NUMS, locale);
  const units = table(UNITS, locale);
  const fused = numTable(FUSED_WEEKS, locale);
  const days = table(WEEKDAYS, locale);
  const months = numTable(MONTHS, locale);

  const c = `${NUM}|${alt(Object.keys(nums))}`;
  const enC = `${NUM}|${Object.keys(EN_N)
    .sort((a, b) => b.length - a.length)
    .join("|")}`;
  const enD = Object.keys(EN_DAYS).join("|");
  const enM = Object.keys(EN_MONTHS)
    .sort((a, b) => b.length - a.length)
    .join("|");
  const qty = `(?:(?<n>${c})\\s*(?<u>${alt(Object.keys(units))})|(?<f>${alt(Object.keys(fused))}))`;
  const either = alt(Object.keys(table(EITHER, locale)));
  const sep = `${p(SEP)}|या|ya|-`;

  const result: FollowupPatterns = {
    nums,
    units,
    fused,
    days,
    months,
    cue: regex(`${L}(?:${p(CUE)})`),
    relative: [
      regex(
        `\\b(?:in|after)\\s+(?:(?:about|around|approximately|roughly)\\s+)?(?<n>${enC})\\s+(?<u>day|week|month)s?\\b(?:'s?\\s+time\\b)?`,
      ),
      regex(`\\b(?<n>${enC})\\s+(?<u>day|week|month)s?\\s+(?:later|from\\s+(?:now|today))\\b`),
      regex(`${L}${qty}\\s*(?:${p(AFTER)})${R}`),
    ],
    vague: [
      regex(`\\b${EN_WEEKDAY_PREFIX}\\s+(?:${enD})\\s+(?:or|to)\\s+(?:${EN_WEEKDAY_PREFIX}\\s+)?(?:${enD})\\b`),
      regex(
        `\\b(?:(?:in|after)\\s+)?(?:a\\s+week\\s+or\\s+two|a\\s+(?:few|couple\\s+of)\\s+(?:days|weeks|months)|(?:${enC})\\s*(?:or|to|-)\\s*(?:${enC})\\s+(?:days|weeks|months)|within\\s+(?:${enC})\\s+(?:day|week|month)s?)\\b|\\bnext\\s+(?:week|month)\\b`,
      ),
      regex(
        `${L}(?:(?:${c})\\s*(?:${sep})?\\s*(?:${c})\\s*(?:${alt(Object.keys(units))})|(?:${either})\\s*(?:${either}|${alt(Object.keys(fused))})\\s*(?:${alt(Object.keys(units))})?|${p(VAGUE)})${R}(?:\\s*(?:${p(AFTER)})${R})?`,
      ),
    ],
    weekday: [
      regex(`\\b${EN_WEEKDAY_PREFIX}\\s+(?<d>${enD})\\b`),
      regex(
        `${L}(?:(?:${p(NEXT)})\\s+(?<d>${alt(Object.keys(days))})(?:\\s+(?:${p(ON)}))?|(?<e>${alt(Object.keys(days))})\\s+(?:${p(ON)}))${R}`,
      ),
    ],
    absolute: [
      regex(
        `\\b(?:(?<d>[0-9]{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?<m>${enM})\\.?|(?<m2>${enM})\\.?\\s+(?<d2>[0-9]{1,2})(?:st|nd|rd|th)?)(?:,?\\s+(?<y>20[0-9]{2}))?\\b`,
      ),
      regex(
        `${L}(?:(?<d>[0-9]{1,2})\\s*(?<m>${alt(Object.keys(months))})|(?<m2>${alt(Object.keys(months))})\\s*(?<d2>[0-9]{1,2})(?:-?(?:${alt(["ന്", "നു", "ആം തീയതി"])}))?)(?:,?\\s+(?<y>20[0-9]{2}))?${R}`,
      ),
    ],
    place: [
      regex(
        "\\b(?:at|in)\\s+(?:the\\s+)?(?<v>(?:[A-Z][\\w'.-]*\\s+){0,3}(?:[Cc]linic|[Hh]ospital|[Hh]ealth\\s+[Cc]ent(?:re|er)|PHC|OPD|[Dd]ispensary))\\b",
        false,
        true,
      ),
      regex(`${L}(?<v>(?:(?<w>[${IND}]+)\\s+)?(?:${p(PLACE)})[${IND}]*)`, false, true),
    ],
    placeStop: new Set(pick(PLACE_STOP, locale).map(normalizeWord)),
  };

  cache.set(locale, result);
  return result;
}

const isLeapYear = (y: number): boolean => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);

const daysInMonth = (y: number, m: number): number => {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
};

const isValidDate = (y: number, m: number, d: number): boolean =>
  Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);

const formatDate = ({ y, m, d }: CalendarDate): string =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function toCalendarDate(base: DateInput): CalendarDate {
  if (typeof base === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(base);
    if (!m) throw new Error(`Invalid calendar date: ${base}`);
    const parsed = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
    if (!isValidDate(parsed.y, parsed.m, parsed.d)) throw new Error(`Invalid calendar date: ${base}`);
    return parsed;
  }
  if (!isValidDate(base.y, base.m, base.d)) throw new Error(`Invalid calendar date: ${JSON.stringify(base)}`);
  return { y: base.y, m: base.m, d: base.d };
}

// Howard Hinnant's civil-calendar conversion so calendar math never touches JS Date.
function daysFromCivil(y: number, m: number, d: number): number {
  const yr = y - (m <= 2 ? 1 : 0);
  const era = Math.floor(yr / 400);
  const yoe = yr - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(z: number): CalendarDate {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  y += m <= 2 ? 1 : 0;
  return { y, m, d };
}

const addCalendarDays = (base: CalendarDate, days: number): CalendarDate =>
  civilFromDays(daysFromCivil(base.y, base.m, base.d) + days);

const diffDays = (a: CalendarDate, b: CalendarDate): number =>
  daysFromCivil(a.y, a.m, a.d) - daysFromCivil(b.y, b.m, b.d);

// Matches Python datetime.date.weekday(): Monday = 0 through Sunday = 6.
const weekdayIndex = (c: CalendarDate): number => (((daysFromCivil(c.y, c.m, c.d) + 3) % 7) + 7) % 7;

/** Parse an English, Indic, or numeric follow-up count in 1..366, or null. */
export function count(s: string, P: FollowupPatterns): number | null {
  const k = normalizeWord(s);
  let v: number | null = own(EN_N, k) ?? own(P.nums, k) ?? null;
  if (v === null) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(k.trim())) return null;
    const f = Number(k);
    v = Number.isInteger(f) ? f : null;
  }
  return v !== null && v > 0 && v <= 366 ? v : null;
}

/** Add n months to a calendar date, returning null when the day does not exist in that month. */
export function plusMonths(base: DateInput, n: number): string | null {
  const b = toCalendarDate(base);
  const total = b.m - 1 + n;
  const m = ((total % 12) + 12) % 12;
  const y = b.y + Math.floor(total / 12);
  if (b.d > daysInMonth(y, m + 1)) return null;
  return formatDate({ y, m: m + 1, d: b.d });
}

/** Resolve a matched relative follow-up phrase against the consultation date. */
export function relative(
  base: DateInput,
  P: FollowupPatterns,
): (m: RegExpMatchArray) => [string | null, boolean] {
  const b = toCalendarDate(base);
  return (m: RegExpMatchArray): [string | null, boolean] => {
    const g = m.groups ?? {};
    let n: number | null;
    let u: string;
    if (g.f) {
      n = own(P.fused, normalizeWord(g.f)) ?? null;
      u = "week";
    } else {
      n = g.n ? count(g.n, P) : null;
      const rawU = (g.u ?? "").toLowerCase();
      u = rawU === "day" || rawU === "week" || rawU === "month" ? rawU : (own(P.units, normalizeWord(rawU)) ?? "");
    }
    if (!n) return [null, true];
    if (u === "month") {
      const v = plusMonths(b, n);
      return [v, v === null];
    }
    return [formatDate(addCalendarDays(b, n * (u === "week" ? 7 : 1))), false];
  };
}

/** Mark any vague follow-up phrase as ambiguous with no resolved date. */
export function vague(m: RegExpMatchArray): [null, true] {
  void m;
  return [null, true];
}

/** Resolve a matched weekday follow-up phrase to the first matching day after base. */
export function weekday(
  base: DateInput,
  P: FollowupPatterns,
): (m: RegExpMatchArray) => [string | null, boolean] {
  const b = toCalendarDate(base);
  const baseWd = weekdayIndex(b);
  return (m: RegExpMatchArray): [string | null, boolean] => {
    const g = m.groups ?? {};
    const d = (g.d || g.e || "").toLowerCase();
    const key = own(EN_DAYS, d) ?? own(P.days, normalizeWord(d));
    const idx = key ? WD.indexOf(key as (typeof WD)[number]) : -1;
    if (idx < 0) return [null, true];
    const ahead = (((idx - baseWd - 1) % 7) + 7) % 7 + 1;
    return [formatDate(addCalendarDays(b, ahead)), false];
  };
}

/** Resolve a matched calendar date phrase on or after base (within 183 days when yearless). */
export function absolute(
  base: DateInput,
  P: FollowupPatterns,
): (m: RegExpMatchArray) => [string | null, boolean] {
  const b = toCalendarDate(base);
  return (m: RegExpMatchArray): [string | null, boolean] => {
    const g = m.groups ?? {};
    const d = Number(g.d || g.d2);
    const mo = (g.m || g.m2 || "").toLowerCase();
    const month = own(EN_MONTHS, mo) ?? own(P.months, normalizeWord(mo));
    const years = g.y ? [Number(g.y)] : [b.y, b.y + 1];
    for (const y of years) {
      if (!month || !isValidDate(y, month, d)) return [null, true];
      const day: CalendarDate = { y, m: month, d };
      if (g.y || diffDays(day, b) >= 0) {
        // A day and month far ahead without a year is unclear (a past date said by mistake).
        return g.y || diffDays(day, b) <= 183 ? [formatDate(day), false] : [null, true];
      }
    }
    return [null, true];
  };
}
