import type { SnoozeMinutes } from "@/lib/db/snoozes";
import { normalize } from "@/lib/plan/urgent";

export type SnoozeRequest = { medicine: string | null; minutes: SnoozeMinutes | null };

// Reminder cues only. "later" or "in a bit" alone never open a snooze request.
// Romanised and Malayalam cues are pending native review.
const CUES = ["remind", "snooze", "reminder", "yaad dila", "याद दिला", "ormippikk", "ഓർമ്മിപ്പിക്ക"];

// "half an hour" is 30, so "an hour" must not match inside it.
const DURATIONS: [RegExp, SnoozeMinutes][] = [
  [/(?<!\d)(half an hour|30 minutes?|thirty minutes?|30 मिनट)(?!\d)/, 30],
  [/(?<!\d)(15 minutes?|fifteen minutes?|15 मिनट)(?!\d)/, 15],
  [/(?<!\d)((?<!half )an hour|1 hour|one hour|1 घंटे)(?!\d)/, 60],
];

// Medicine is the words after "my" up to a stop word, a digit or punctuation.
const MEDICINE = /\bmy\s+(.+?)(?=\s+(?:in|for|later)\b|\s+\d|[.,!?]|$)/i;

export function detectSnooze(text: string): SnoozeRequest | null {
  const t = normalize(text);
  if (!CUES.some((c) => t.includes(c))) return null;

  const found = new Set<SnoozeMinutes>();
  for (const [re, minutes] of DURATIONS) {
    if (re.test(t)) found.add(minutes);
  }
  // Two different durations is ambiguous: ask, do not guess.
  const minutes = found.size === 1 ? [...found][0] : null;

  const medicine = text.match(MEDICINE)?.[1]?.trim() || null;
  return { medicine, minutes };
}
