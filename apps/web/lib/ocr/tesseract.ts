import type { Block, Line } from "tesseract.js";
import { dependencies } from "../../package.json";
import { MAX_OCR_LINES, OcrResult, type OcrLine } from "@/lib/db/documents";
import { loadTesseract } from "./runtime";
import type { OcrEngine } from "./types";

type TextBlock = { paragraphs: { lines: Pick<Line, "text" | "bbox">[] }[] };

export class OcrLineLimitError extends Error {}

const fraction = (value: number, size: number) => Math.max(0, Math.min(1, value / size));

export function linesFromBlocks(blocks: TextBlock[], width: number, height: number) {
  const lines: OcrLine[] = [];
  let skippedLines = 0;
  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        const text = line.text.trim().normalize("NFC");
        if (!text) continue;
        if (lines.length + skippedLines === MAX_OCR_LINES) throw new OcrLineLimitError();
        // Stored OCR uses a 1000 UTF-16 code unit limit.
        if (text.length > 1000) {
          skippedLines++;
          continue;
        }
        const { x0, y0, x1, y1 } = line.bbox;
        const x = fraction(x0, width);
        const y = fraction(y0, height);
        lines.push({
          id: crypto.randomUUID(),
          text,
          box: { x, y, w: Math.max(0, fraction(x1, width) - x), h: Math.max(0, fraction(y1, height) - y) },
        });
      }
    }
  }
  return { lines, skippedLines };
}

export const tesseractEngine: OcrEngine = {
  async recognize({ blob, width, height, languages }, signal) {
    const abort = () => new DOMException("Photo reading stopped", "AbortError");
    if (signal.aborted) throw abort();
    let terminate: (() => void) | undefined;
    let onAbort: () => void = () => {};
    try {
      const { startWorker, default: { OEM, PSM } } = await loadTesseract();
      if (signal.aborted) throw abort();

      const interrupted = new Promise<never>((_, reject) => {
        onAbort = () => reject(abort());
        signal.addEventListener("abort", onAbort, { once: true });
      });
      let onWorkerError: () => void = () => {};
      const failed = new Promise<never>((_, reject) => {
        onWorkerError = () => reject(new Error("Could not read this photo"));
      });
      const starting = startWorker(languages.join("+"), OEM.LSTM_ONLY, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr/core",
        langPath: "/ocr/lang",
        workerBlobURL: false,
        gzip: true,
        errorHandler: onWorkerError,
      });
      terminate = starting.terminate;
      const started = await Promise.race([starting.ready, interrupted, failed]);
      const blocks = await Promise.race([
        (async (): Promise<Block[]> => {
          await started.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
          if (signal.aborted) throw abort();
          const { data } = await started.recognize(blob, {}, { blocks: true });
          return data.blocks ?? [];
        })(),
        interrupted,
        failed,
      ]);
      const { lines, skippedLines } = linesFromBlocks(blocks, width, height);
      const result = OcrResult.parse({
        engine: "tesseract.js",
        engineVersion: dependencies["tesseract.js"],
        processingPlace: "device",
        languages,
        createdAt: new Date().toISOString(),
        lines,
      });
      return { result, skippedLines };
    } catch (error) {
      if (signal.aborted) throw abort();
      if (error instanceof OcrLineLimitError) throw error;
      throw new Error("Could not read this photo");
    } finally {
      signal.removeEventListener("abort", onAbort);
      terminate?.();
    }
  },
};
