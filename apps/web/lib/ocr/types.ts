import type { OcrResult } from "@/lib/db/documents";

export type OcrLanguage = "eng" | "mal" | "hin";

export type OcrEngine = {
  recognize(
    input: { blob: Blob; width: number; height: number; languages: OcrLanguage[] },
    signal: AbortSignal,
  ): Promise<{ result: OcrResult; skippedLines: number }>;
};
