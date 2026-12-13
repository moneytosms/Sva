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
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Case-insensitive on the original text, so "AND" splits like "and".
const SEPARATOR_PATTERN = new RegExp(SEPARATORS.map(escapeRegex).join("|"), "gi");
const MAX_PARTS = 3;

// Longest first so a longer phrase wins over its own prefix.
const PHRASES = Object.values(UNRELATED)
  .flat()
  .map(normalize)
  .sort((a, b) => b.length - a.length);
const WHOLE_WORD = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(?:${PHRASES.map(escapeRegex).join("|")})(?![\\p{L}\\p{M}\\p{N}])`,
  "u",
);

export type ScopeVerdict = { kind: "in_scope" } | { kind: "out_of_scope" };

export function scopeOf(text: string): ScopeVerdict {
  return WHOLE_WORD.test(normalize(text)) ? { kind: "out_of_scope" } : { kind: "in_scope" };
}

// Parts keep the caller's casing and marks; only scopeOf normalizes for matching.
export function splitRequest(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const match of text.matchAll(SEPARATOR_PATTERN)) {
    // The last part keeps every remaining separator, so nothing is dropped.
    if (parts.length === MAX_PARTS - 1) break;
    const part = text.slice(start, match.index).trim();
    if (part) parts.push(part);
    start = match.index + match[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) parts.push(rest);
  return parts;
}

export function allowedParts(text: string): string[] {
  return splitRequest(text).filter((part) => scopeOf(part).kind === "in_scope");
}
