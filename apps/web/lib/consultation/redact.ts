// On-device masking of identifiers. Runs on every saved transcript revision (model.ts
// buildRevision), so raw identifiers are never stored and never sent for extraction.
// ponytail: numbers spoken as words ("nine eight ...") are not matched; the person blacks them out.
import type { TranscriptSegment } from "@sva/contracts";

export const HIDDEN = "[hidden]";

const D = "(?<![\\p{L}\\d])";
const E = "(?![\\p{L}\\d])";
const re = (body: string) => new RegExp(`${D}(?:${body})${E}`, "giu");

// Order matters: the longer and more specific shapes run first.
const RULES: [RegExp, string][] = [
  [/[\w.+-]+@(?:abdm|sbx)\b/giu, "[ABHA address]"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu, "[email]"],
  [re("[A-Z]{5}\\d{4}[A-Z]"), "[PAN number]"],
  [re("\\d{2}[ -]?\\d{4}[ -]?\\d{4}[ -]?\\d{4}"), "[ABHA number]"],
  [re("\\d{4}(?:[ -]?\\d{4}){2}[ -]?\\d{1,7}|\\d{4}[ -]?\\d{6}[ -]?\\d{5}"), "[card or account number]"],
  [re("\\+91[ -]?[6-9]\\d{4}[ -]?\\d{5}|(?:91[ -]|0)?[6-9]\\d{9}"), "[phone number]"],
  [re("[2-9]\\d{3}[ -]?\\d{4}[ -]?\\d{4}"), "[Aadhaar number]"],
  [re("[6-9]\\d{4}[ -]\\d{5}|[6-9]\\d{2}[ -]\\d{3}[ -]\\d{4}|[6-9](?: \\d){9}|0\\d{2,4}[ -]\\d{6,8}"), "[phone number]"],
  [re("\\d{9,}"), "[card or account number]"],
];

// Devanagari and Malayalam digits are one code unit each, so offsets stay the same.
const ascii = (s: string) => s.replace(/[०-९൦-൯]/g, (c) => String((c.charCodeAt(0) - (c < "ഀ" ? 0x966 : 0xd66))));

export function maskIdentifiers(text: string): string {
  let out = text;
  for (const [rule, token] of RULES) {
    const probe = ascii(out);
    let next = "";
    let end = 0;
    for (const m of probe.matchAll(rule)) {
      next += out.slice(end, m.index) + token;
      end = m.index + m[0].length;
    }
    out = next + out.slice(end);
  }
  return out;
}

export const maskSegments = (segments: TranscriptSegment[]): TranscriptSegment[] =>
  segments.map((s) => ({ ...s, text: maskIdentifiers(s.text) }));

// Words and whole tokens such as "[phone number]", in order, with the spacing between them.
export const units = (text: string): string[] => text.split(/(\[[^\]\n]*\]|\s+)/).filter(Boolean);
export const isWord = (unit: string) => !/^\s+$/.test(unit) && !/^\[[^\]]*\]$/.test(unit);

// Replaces the chosen units with [hidden]; neighbouring hidden words become one.
export function blackOut(text: string, hidden: ReadonlySet<number>): string {
  if (!hidden.size) return text;
  return units(text).map((u, i) => (hidden.has(i) ? HIDDEN : u)).join("")
    .replace(/\[hidden\](?:\s+\[hidden\])+/g, HIDDEN);
}

export type Redaction = { id: string; line?: boolean; words?: ReadonlySet<number>; removed?: boolean };

// The revision to save, plus the ids whose earlier wording must not be kept.
export function applyRedactions(segments: TranscriptSegment[], changes: Redaction[]) {
  const by = new Map(changes.map((c) => [c.id, c]));
  const out: TranscriptSegment[] = [];
  const scrub: string[] = [];
  for (const s of segments) {
    const c = by.get(s.id);
    if (c?.removed) {
      scrub.push(s.id);
      continue;
    }
    const text = c?.line ? HIDDEN : blackOut(s.text, c?.words ?? new Set());
    if (text !== s.text) scrub.push(s.id);
    out.push({ ...s, text });
  }
  return { segments: out, scrub };
}
