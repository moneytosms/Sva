// External OCR wire contracts. Mirrors contracts/python/sva_contracts/ocr.py.
// Does not import ./index (it is re-exported there), so it carries its own
// small helpers, like the server contracts.
import { z } from "zod";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const cps = (s: string): number => Array.from(s).length;

const Uuid = z.string().regex(UUID_RE);
const Fraction = z.number().min(0).max(1);
const LineText = z.string().refine((s) => !LONE_SURROGATE.test(s) && cps(s) >= 1 && cps(s) <= 1000, "length must be 1..1000 code points");
const MaxInt = Number.MAX_SAFE_INTEGER;

export const OcrMetadata = z
  .strictObject({ sessionId: Uuid, externalProcessingConsent: z.boolean() })
  .refine((m) => m.externalProcessingConsent, "external reading requires separate external consent");

export const OcrBox = z.strictObject({ x: Fraction, y: Fraction, w: Fraction, h: Fraction });

export const OcrLineOut = z.strictObject({ text: LineText, box: OcrBox });

export const OcrExtractResponse = z
  .strictObject({
    schemaVersion: z.literal("1.0"),
    requestId: Uuid,
    engine: z.literal("azure-document-intelligence"),
    processingPlace: z.literal("external"),
    pageCount: z.number().int().min(1).max(MaxInt),
    pagesRead: z.number().int().min(1).max(MaxInt),
    lines: z.array(OcrLineOut).max(500),
    warnings: z.array(z.enum(["PAGES_TRUNCATED", "LINES_TRUNCATED"])),
  })
  .refine((r) => r.pagesRead <= r.pageCount, "pagesRead cannot exceed pageCount");

export const OcrStatus = z.strictObject({
  schemaVersion: z.literal("1.0"),
  external: z.strictObject({
    provider: z.enum(["azure-document-intelligence", "none"]),
    state: z.enum(["ready", "disabled"]),
  }),
  maxBytes: z.number().int().min(1).max(MaxInt),
  maxPages: z.number().int().min(1).max(MaxInt),
});

export const OCR_SCHEMAS = { OcrMetadata, OcrExtractResponse, OcrStatus } as const;
