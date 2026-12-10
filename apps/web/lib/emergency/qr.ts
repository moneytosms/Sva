// A QR code that is too dense to scan from a phone screen fails outright, so the card text is cut to
// a size that stays comfortably scannable. Lines are dropped from the end, never mid-line, so every
// line that is shown is complete.
export const QR_MAX_BYTES = 900;

const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

export function fitQrText(text: string): { text: string; shown: number; total: number } {
  const lines = text === "" ? [] : text.split("\n");
  let shown = lines.length;
  while (shown > 0 && utf8Bytes(lines.slice(0, shown).join("\n")) > QR_MAX_BYTES) shown--;
  return { text: lines.slice(0, shown).join("\n"), shown, total: lines.length };
}
