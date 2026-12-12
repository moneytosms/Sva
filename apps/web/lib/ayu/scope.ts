// Health-scope check for Ayu requests (SPEC story 33, section C, #278). It is a
// deny list for topics that are never health work, not a health classifier:
// text that matches nothing stays in scope and goes to the bounded rules,
// which already answer "unrecognized". An unrelated topic wins even when
// health words appear, so "write a poem about my medicine" is out of scope.
// Matching is a normalized whole-word check: "filmy" and "newsletter" are in.
import { normalize } from "@/lib/plan/urgent";

const UNRELATED: Record<"en" | "romanised" | "ml" | "hi", string[]> = {
  en: [
    "joke",
    "jokes",
    "poem",
    "song",
    "lyrics",
    "tell me a story",
    "movie",
    "film",
    "cricket",
    "football",
    "match score",
    "weather",
    "news",
    "horoscope",
    "astrology",
    "election",
    "politics",
    "stock price",
    "share price",
    "bitcoin",
    "crypto",
    "write code",
    "coding",
    "python",
    "javascript",
    "homework",
    "essay",
    "translate",
    "flight",
    "train ticket",
    "hotel booking",
    "shopping",
    "amazon",
    "flipkart",
    "play music",
    "video game",
    "recipe",
  ],
  romanised: ["chutkula", "gaana", "mausam", "kahani", "thamasha", "paattu", "kalavastha"],
  // Pending native review (M6-AYU-04a).
  ml: ["തമാശ", "പാട്ട്", "കാലാവസ്ഥ", "കഥ", "സിനിമ", "ക്രിക്കറ്റ്"],
  // Pending native review (M6-AYU-04a).
  hi: ["चुटकुला", "गाना", "मौसम", "कहानी", "फिल्म", "क्रिकेट"],
};

// Requests are split on coordinators in English, romanised Malayalam, Malayalam
// and Hindi, so a mixed request keeps only its separable health part.
const SEPARATORS = [";", ". ", " and ", " also ", " aur ", " pinne ", " और ", " പിന്നെ "];
const SEPARATOR_PATTERN = new RegExp(
  SEPARATORS.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
  "g",
);
const MAX_PARTS = 3;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Longest first so a longer phrase wins over its own prefix.
const PHRASES = Object.values(UNRELATED)
  .flat()
  .map(normalize)
  .sort((a, b) => b.length - a.length);
const WHOLE_WORD = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(?:${PHRASES.map(escape).join("|")})(?![\\p{L}\\p{M}\\p{N}])`,
  "u",
);

export type ScopeVerdict = { kind: "in_scope" } | { kind: "out_of_scope" };

export function scopeOf(text: string): ScopeVerdict {
  return WHOLE_WORD.test(normalize(text)) ? { kind: "out_of_scope" } : { kind: "in_scope" };
}

export function splitRequest(text: string): string[] {
  const t = normalize(text);
  const parts: string[] = [];
  // The separator that ended each part, so the third part can keep the wording.
  const separators: string[] = [];
  let start = 0;
  for (const match of t.matchAll(SEPARATOR_PATTERN)) {
    const part = t.slice(start, match.index).trim();
    if (part) {
      parts.push(part);
      separators.push(match[0]);
    }
    start = match.index + match[0].length;
  }
  const tail = t.slice(start).trim();
  if (tail) parts.push(tail);
  if (parts.length <= MAX_PARTS) return parts;

  // At most three parts: the remainder stays one part for the caller to refuse.
  const rest = [parts[2]];
  for (let i = MAX_PARTS; i < parts.length; i += 1) {
    rest.push(separators[i - 1], parts[i]);
  }
  return [parts[0], parts[1], rest.join("")];
}

export function allowedParts(text: string): string[] {
  return splitRequest(text).filter((part) => scopeOf(part).kind === "in_scope");
}
