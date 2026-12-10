// Splits a reply into sentence chunks so Ayu can start speaking after the
// first one is synthesized. Pure: chunks are trimmed slices of the input, so
// joining them with spaces gives back the same words (nothing reworded or
// translated). Lengths count code points because Malayalam and Hindi use
// combining marks and emoji are surrogate pairs.
export const MAX_CHUNK_CHARS = 200;
export const MAX_CHUNKS = 12;
export const MIN_CHUNK_CHARS = 24;

const ABBREVIATIONS = /(?:^|\s)(?:Dr|Mr|Mrs|Ms|St|vs)\.$/i;

const len = (s: string) => Array.from(s).length;

function segment(text: string, locale: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      return Array.from(new Intl.Segmenter(locale, { granularity: "sentence" }).segment(text), (s) => s.segment);
    } catch {
      // Unsupported locale tag: fall through to the regex.
    }
  }
  return text.split(/(?<=[.!?।])\s+/);
}

function sentences(text: string, locale: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n+/)) {
    let carry = "";
    for (const raw of segment(line, locale)) {
      const piece = `${carry} ${raw}`.trim();
      // Intl breaks after "Dr. "; rejoin. Decimals ("2.5") never break: both
      // Intl and the regex need whitespace after the stop.
      if (ABBREVIATIONS.test(piece)) {
        carry = piece;
        continue;
      }
      carry = "";
      if (piece) out.push(piece);
    }
    if (carry) out.push(carry);
  }
  return out;
}

function cut(piece: string): string[] {
  const out: string[] = [];
  let rest = Array.from(piece);
  while (rest.length > MAX_CHUNK_CHARS) {
    const head = rest.slice(0, MAX_CHUNK_CHARS + 1);
    let at = head.lastIndexOf(",", MAX_CHUNK_CHARS - 1);
    if (at > 0) at += 1;
    else {
      at = head.lastIndexOf(" ");
      if (at <= 0) at = MAX_CHUNK_CHARS;
    }
    out.push(rest.slice(0, at).join("").trim());
    rest = Array.from(rest.slice(at).join("").trim());
  }
  if (rest.length) out.push(rest.join(""));
  return out.filter(Boolean);
}

function mergeShort(pieces: string[]): string[] {
  const out: string[] = [];
  for (const p of pieces) {
    const prev = out.at(-1);
    if (prev !== undefined && len(prev) < MIN_CHUNK_CHARS && len(prev) + 1 + len(p) <= MAX_CHUNK_CHARS) out[out.length - 1] = `${prev} ${p}`;
    else out.push(p);
  }
  const last = out.at(-1);
  const before = out.at(-2);
  if (last !== undefined && before !== undefined && len(last) < MIN_CHUNK_CHARS && len(before) + 1 + len(last) <= MAX_CHUNK_CHARS) {
    out.splice(-2, 2, `${before} ${last}`);
  }
  return out;
}

function pack(pieces: string[]): string[] {
  if (pieces.length <= MAX_CHUNKS) return pieces;
  const out: string[] = [];
  for (const p of pieces) {
    const prev = out.at(-1);
    if (prev !== undefined && (len(prev) + 1 + len(p) <= MAX_CHUNK_CHARS || out.length === MAX_CHUNKS)) out[out.length - 1] = `${prev} ${p}`;
    else out.push(p);
  }
  return out;
}

export function splitSentences(text: string, locale: string): string[] {
  if (!text.trim()) return [];
  return pack(mergeShort(sentences(text, locale).flatMap(cut)));
}
