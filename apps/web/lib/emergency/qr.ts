import qrcode from "qrcode-generator";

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

// qrcode-generator's default stringToBytes strips high bytes (charCode & 0xff), corrupting Malayalam
// and Hindi text. Encoding to UTF-8 bytes keeps non-ASCII card text intact across scanners.
export function emergencyQrMatrix(text: string): boolean[][] {
  if (!text) return [];
  const previous = qrcode.stringToBytes;
  qrcode.stringToBytes = (value: string) => Array.from(new TextEncoder().encode(value));
  try {
    const qr = qrcode(0, "M");
    qr.addData(text, "Byte");
    qr.make();
    const n = qr.getModuleCount();
    const rows: boolean[][] = [];
    for (let r = 0; r < n; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < n; c++) row.push(qr.isDark(r, c));
      rows.push(row);
    }
    return rows;
  } finally {
    qrcode.stringToBytes = previous;
  }
}
