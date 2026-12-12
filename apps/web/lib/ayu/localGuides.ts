// Offline fallback matcher over bundled, cited civic guides (#280).
// Matches English tokens only; returns a single verbatim block with citations
// or null on weak, tied, or out-of-scope input. Never summarizes or joins blocks.
import type { GuideAnswerMatch } from "@sva/contracts";
import { allBlocks, type GuideBlockEntry } from "@/lib/civic/guides";
import type { LocaleCode } from "@/lib/i18n/types";
import { normalize } from "@/lib/plan/urgent";
import { scopeOf } from "./scope";

const STOP_WORDS = new Set([
  "a", "about", "after", "all", "also", "am", "an", "and", "any", "are", "as", "at",
  "be", "because", "been", "before", "being", "between", "but", "by",
  "can", "could",
  "did", "do", "does", "during",
  "for", "from",
  "get", "give", "got",
  "had", "has", "have", "he", "her", "here", "him", "his", "how",
  "i", "if", "in", "into", "is", "it", "its",
  "just",
  "may", "me", "might", "more", "most", "must", "my",
  "no", "not",
  "of", "on", "only", "or", "other", "our", "out", "over",
  "please",
  "shall", "she", "should", "show", "so", "some", "such",
  "tell", "than", "that", "the", "their", "them", "then", "there", "these", "they", "this", "those", "through", "to",
  "under", "up", "us",
  "very",
  "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom", "whose", "why", "will", "with", "would",
  "yes", "you", "your",
]);

const WORD = /[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*/gu;
const MIN_SCORE = 2;

function tokenize(text: string): Set<string> {
  const matches = normalize(text).match(WORD) ?? [];
  const tokens = new Set<string>();
  for (const token of matches) {
    if (!STOP_WORDS.has(token)) tokens.add(token);
  }
  return tokens;
}

type IndexedBlock = {
  entry: GuideBlockEntry;
  tokens: Set<string>;
};

const INDEX: readonly IndexedBlock[] = allBlocks()
  .filter((entry) => entry.sources.length > 0)
  .map((entry) => ({
    entry,
    tokens: tokenize(`${entry.guideTitle} ${entry.section} ${entry.block.text}`),
  }));

function toMatch(entry: GuideBlockEntry): GuideAnswerMatch {
  return {
    guideId: entry.guideId,
    guideTitle: entry.guideTitle,
    sectionHeading: entry.section,
    blockId: entry.block.id,
    text: entry.block.text,
    caveat: entry.block.caveat,
    lastVerified: entry.lastVerified,
    sources: entry.sources.map(({ title, publisher, url, accessed, kind }) => ({
      title,
      publisher,
      url,
      accessed,
      kind,
    })),
  };
}

// Returns one bundled guide block with its citation when the question matches it strongly, else null.
export function localGuideAnswer(question: string, locale: LocaleCode): GuideAnswerMatch | null {
  void locale;
  if (scopeOf(question).kind === "out_of_scope") return null;
  const qTokens = tokenize(question);
  if (qTokens.size < MIN_SCORE) return null;

  let bestScore = 0;
  let runnerUpScore = 0;
  let bestEntry: GuideBlockEntry | null = null;

  for (const { entry, tokens } of INDEX) {
    let score = 0;
    for (const token of qTokens) {
      if (tokens.has(token)) score += 1;
    }
    if (score > bestScore) {
      runnerUpScore = bestScore;
      bestScore = score;
      bestEntry = entry;
    } else if (score > runnerUpScore) {
      runnerUpScore = score;
    }
  }

  if (!bestEntry || bestScore < MIN_SCORE || bestScore <= runnerUpScore) return null;
  return toMatch(bestEntry);
}
