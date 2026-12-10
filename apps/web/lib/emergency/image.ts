import type { LocaleCode } from "@/lib/i18n/types";
import type { CardRow } from "./card";

// A6 proportion (105 mm x 148 mm) at crisp print/share resolution.
const CARD_WIDTH = 840;
const CARD_HEIGHT = 1184;
const PADDING = 56;
const A6_PT_WIDTH = 298;
const A6_PT_HEIGHT = 420;

const CANVAS_FONT =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Malayalam", "Noto Sans Devanagari", "Sva Noto Sans Malayalam", "Sva Noto Sans Devanagari", sans-serif';

async function loadLocaleFonts(locale: LocaleCode): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document) || !document.fonts?.load) return;
  const family = locale === "ml-IN" ? "Sva Noto Sans Malayalam" : locale === "hi-IN" ? "Sva Noto Sans Devanagari" : null;
  if (family) {
    try {
      await Promise.all([
        document.fonts.load(`400 28px "${family}"`),
        document.fonts.load(`700 32px "${family}"`),
      ]);
    } catch {
      // System or fallback font renders if the bundled face has not loaded yet.
    }
  }
  try {
    await document.fonts.ready;
  } catch {
    // Proceed with currently available fonts.
  }
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    // Break a single long token that exceeds maxWidth by code points.
    if (ctx.measureText(current).width > maxWidth) {
      let chunk = "";
      for (const ch of current) {
        if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) lines.push(chunk);
    } else {
      lines.push(current);
    }
  }
  return lines;
}

async function drawCardCanvas(rows: CardRow[], locale: LocaleCode, title: string, notice?: string): Promise<HTMLCanvasElement> {
  if (typeof document === "undefined") {
    throw new Error("Canvas rendering requires a browser document.");
  }
  await loadLocaleFonts(locale);
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create 2D canvas context.");
  }

  // Solid white ground (required for JPEG/PDF without alpha transparency).
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Header band in Sva navy.
  const headerHeight = 132;
  ctx.fillStyle = "#2e4a67";
  ctx.fillRect(0, 0, CARD_WIDTH, headerHeight);

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.font = `700 40px ${CANVAS_FONT}`;
  ctx.fillText(title, PADDING, headerHeight / 2);

  // Border frame.
  ctx.strokeStyle = "#d9e0e8";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, CARD_WIDTH - 4, CARD_HEIGHT - 4);

  const contentWidth = CARD_WIDTH - PADDING * 2;
  const footerReserved = notice ? 88 : 40;
  const maxContentY = CARD_HEIGHT - footerReserved;
  let y = headerHeight + 44;

  ctx.textBaseline = "top";
  for (const row of rows) {
    if (y >= maxContentY - 40) break;
    ctx.fillStyle = "#52667c";
    ctx.font = `600 22px ${CANVAS_FONT}`;
    ctx.fillText(row.label, PADDING, y);
    y += 30;

    ctx.fillStyle = "#172b40";
    ctx.font = `700 28px ${CANVAS_FONT}`;
    const valueLines = wrapLines(ctx, row.value, contentWidth);
    for (const line of valueLines) {
      if (y >= maxContentY - 32) break;
      ctx.fillText(line, PADDING, y);
      y += 36;
    }

    y += 14;
    if (y < maxContentY - 12) {
      ctx.strokeStyle = "#e6ebf1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PADDING, y - 6);
      ctx.lineTo(CARD_WIDTH - PADDING, y - 6);
      ctx.stroke();
      y += 10;
    }
  }

  if (notice) {
    ctx.fillStyle = "#52667c";
    ctx.font = `500 20px ${CANVAS_FONT}`;
    ctx.textBaseline = "bottom";
    ctx.fillText(notice, PADDING, CARD_HEIGHT - 32, contentWidth);
  }

  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode card image."));
      },
      type,
      quality,
    );
  });
}

// Pure one-page A6 PDF wrapper around a JPEG stream (/DCTDecode) with exact xref byte offsets.
export function buildJpegPdf(jpegBytes: Uint8Array, widthPx: number, heightPx: number): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(widthPx) || !Number.isFinite(heightPx) || widthPx <= 0 || heightPx <= 0) {
    throw new Error("PDF image dimensions must be positive.");
  }
  const encoder = new TextEncoder();
  const scale = Math.min(A6_PT_WIDTH / widthPx, A6_PT_HEIGHT / heightPx);
  const drawW = Number((widthPx * scale).toFixed(2));
  const drawH = Number((heightPx * scale).toFixed(2));
  const offsetX = Number(((A6_PT_WIDTH - drawW) / 2).toFixed(2));
  const offsetY = Number(((A6_PT_HEIGHT - drawH) / 2).toFixed(2));
  const contentStream = `q ${drawW} 0 0 ${drawH} ${offsetX} ${offsetY} cm /Im0 Do Q`;

  const chunks: Uint8Array[] = [];
  let length = 0;
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    length += bytes.length;
  };
  const pushText = (text: string) => pushBytes(encoder.encode(text));

  pushText("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const offsets: number[] = [];
  const startObj = (id: number) => {
    offsets[id] = length;
    pushText(`${id} 0 obj\n`);
  };

  startObj(1);
  pushText("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  pushText("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  startObj(3);
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A6_PT_WIDTH} ${A6_PT_HEIGHT}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  startObj(4);
  pushText(
    `<< /Type /XObject /Subtype /Image /Width ${Math.round(widthPx)} /Height ${Math.round(heightPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushText("\nendstream\nendobj\n");

  startObj(5);
  pushText(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`);

  const xrefOffset = length;
  pushText("xref\n0 6\n0000000000 65535 f \n");
  for (let id = 1; id <= 5; id++) {
    pushText(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(new ArrayBuffer(length));
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

export async function renderCardImage(rows: CardRow[], locale: LocaleCode, title: string, notice?: string): Promise<Blob> {
  const canvas = await drawCardCanvas(rows, locale, title, notice);
  return canvasToBlob(canvas, "image/png");
}

export async function renderCardPdf(rows: CardRow[], locale: LocaleCode, title: string, notice?: string): Promise<Blob> {
  const canvas = await drawCardCanvas(rows, locale, title, notice);
  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildJpegPdf(jpegBytes, canvas.width, canvas.height);
  return new Blob([pdfBytes], { type: "application/pdf" });
}
