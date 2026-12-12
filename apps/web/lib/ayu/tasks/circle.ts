import type { CirclePerson } from "@sva/contracts";
import type { z } from "zod";
import { type DoseCounts, doseCounts, isStale } from "@/lib/circle/pill";
import { normalize } from "@/lib/plan/urgent";

// Care-circle status questions. Output is data only: Ayu shows the facts, it never reads them
// as a health conclusion. "Not reported" stays a count, never "missed".

type Person = z.infer<typeof CirclePerson>;

export type CircleQuestion = { name: string | null };

// Normalized substrings. Hindi and Malayalam are pending native review.
const CUES = [
  "how is ",
  "how's ",
  "did amma",
  "did mom",
  "did dad",
  "did my mother",
  "did my father",
  "care circle update",
  "family update",
  "कैसी है",
  "कैसे हैं",
  "എങ്ങനെയുണ്ട്",
].map((c) => normalize(c));

// The word after "how is", "how's" or "did". Pronouns are not names.
const NAME = /\b(?:how\s+is|how['’ʼ]s|did)\s+([^\s?.,!;:]+)/i;
const NOT_NAMES = new Set(["my", "i", "he", "she"]);

export function detectCircleQuestion(text: string): CircleQuestion | null {
  const t = normalize(text);
  if (!CUES.some((c) => t.includes(c))) return null;

  const word = text.match(NAME)?.[1] ?? null;
  const name = word !== null && !NOT_NAMES.has(word.toLowerCase()) ? word : null;
  return { name };
}

export type CircleFacts = {
  personId: string;
  displayName: string;
  publishedAt: string | null;
  stale: boolean;
  counts: DoseCounts | null;
};

// Counts follow the same view_adherence scope as the status pill: no scope, no counts.
export function circleFacts(person: Person, now: Date): CircleFacts {
  const publishedAt = person.publishedAt ?? null;
  const showAdherence = person.scopes.includes("view_adherence");
  return {
    personId: person.subjectId,
    displayName: person.displayName,
    publishedAt,
    stale: person.stale || isStale(publishedAt, now),
    counts: showAdherence ? doseCounts(person.summary) : null,
  };
}

// An exact (case-insensitive) name match wins. No match, or no name, returns everyone so
// Ayu never answers about a person it guessed at.
export function matchPeople(people: Person[], name: string | null): Person[] {
  if (name === null) return people;
  const wanted = name.toLowerCase();
  const matched = people.filter((p) => p.displayName.toLowerCase() === wanted);
  return matched.length > 0 ? matched : people;
}
