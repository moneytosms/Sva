import { normalize } from "@/lib/plan/urgent";

const VISIT_PREP_PHRASES: readonly string[] = [
  "prepare for my visit",
  "visit summary",
  "summary for the doctor",
  "prepare my next appointment",
  "डॉक्टर के लिए सारांश", // Pending native review
  "ഡോക്ടർക്ക് സംഗ്രഹം", // Pending native review
];

const NORMALIZED_VISIT_PREP_PHRASES = VISIT_PREP_PHRASES.map(normalize);

export function detectVisitPrep(text: string): boolean {
  const normalized = normalize(text);
  return NORMALIZED_VISIT_PREP_PHRASES.some((phrase) => normalized.includes(phrase));
}
