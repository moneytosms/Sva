import type { StoredDocument } from "@/lib/db/documents";
import { isLocalDate } from "@/lib/plan/dates";
import { normalizeCommand } from "./visitWalkthrough";

// Send only a recognized test name to matching. OCR lines can contain identifiers
// and findings, so the complete text and collection date stay on the device.
const TEST_NAMES = [
  [/\b(?:cbc|complete blood count|full blood count|fbc)\b/i, "CBC (complete blood count)"],
  [/\b(?:hba1c|hemoglobin a1c)\b/i, "HbA1c"],
  [/\b(?:lipid profile|cholesterol test)\b/i, "Lipid profile"],
  [/\b(?:urinalysis|urine (?:routine|test|culture))\b/i, "Urine test"],
  [/\b(?:thyroid (?:test|profile)|tsh)\b/i, "Thyroid test"],
  [/\b(?:blood (?:test|work)|hemogram)\b/i, "Blood test"],
  [/\b(?:ultrasound|sonography)\b/i, "Ultrasound"],
  [/\bx[ -]?ray\b/i, "X-ray"],
] as const;

export function reportTestName(text: string) {
  return TEST_NAMES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export function reportDate(text: string): string | null {
  const label = /\b(?:sample\s+collected|collection(?:\s+date)?|collected(?:\s+on)?)\s*[:\-]?\s*(.+)/i.exec(text)?.[1];
  if (!label) return null;
  const iso = /^\d{4}-\d{2}-\d{2}(?=$|\b)/.exec(label)?.[0];
  if (iso && isLocalDate(iso)) return iso;
  const named = /^(\d{1,2})[ -]+([a-z]+)[ ,-]+(\d{4})\b/i.exec(label);
  if (!named) return null;
  const month = MONTHS.findIndex((value) => value === named[2].toLowerCase() || value.slice(0, 3) === named[2].toLowerCase());
  if (month < 0) return null;
  const date = `${named[3]}-${String(month + 1).padStart(2, "0")}-${named[1].padStart(2, "0")}`;
  return isLocalDate(date) ? date : null;
}

export function reportMetadata(doc: Pick<StoredDocument, "ocr" | "docDate">) {
  const lines = doc.ocr?.lines.slice(0, 18).map(({ text }) => text) ?? [];
  const title = lines.map(reportTestName).find((value) => value !== null) ?? null;
  const collected = lines.map(reportDate).find((value) => value !== null) ?? null;
  return { title, collected, date: collected ?? doc.docDate };
}

export function reportLinkRequest(text: string) {
  const command = normalizeCommand(text);
  const match = /^(?:please )?(?:attach|link) ((?:.+? )?report)(?: to (.+))?$/u.exec(command);
  return match ? { report: reportTestName(match[1]), task: match[2] ?? null } : null;
}

export function reportChoice(text: string, dates: readonly (string | null)[]) {
  const command = normalizeCommand(text);
  if (/\b(?:don t|do not|not|except|instead of)\b/u.test(command)) return null;
  const ordinal = /^(?:report |option |number )?(one|two|three|four|five|first|second|third|fourth|fifth|[1-9]\d*)$/u.exec(command)?.[1];
  if (ordinal) {
    const names = ["one", "two", "three", "four", "five", "first", "second", "third", "fourth", "fifth"];
    const named = names.indexOf(ordinal);
    const index = named < 0 ? Number(ordinal) - 1 : named % 5;
    return index < dates.length ? index : null;
  }
  const day = /(?:^|\s)(\d{1,2})(?:st|nd|rd|th)?(?:\s|$)/u.exec(command)?.[1];
  if (!day) return null;
  const month = MONTHS.findIndex((value) => command.split(" ").some((word) => value === word || value.slice(0, 3) === word));
  const matches = dates.flatMap((date, index) => date && Number(date.slice(-2)) === Number(day)
    && (month < 0 || Number(date.slice(5, 7)) === month + 1) ? [index] : []);
  return matches.length === 1 ? matches[0] : null;
}
