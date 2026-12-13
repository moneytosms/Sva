import { OcrExtractResponse, OcrMetadata, OcrStatus } from "@sva/contracts";
import type { OcrResult } from "@/lib/db/documents";
import { pendingProcessingMode } from "@/lib/processing/mode";
import { apiUrl } from "@/lib/platform/api";

type Status = ReturnType<typeof OcrStatus.parse>;
export type OcrWarning = ReturnType<typeof OcrExtractResponse.parse>["warnings"][number];

const disabled: Status = {
  schemaVersion: "1.0", external: { provider: "none", state: "disabled" }, maxBytes: 1, maxPages: 1,
};

export class ExternalOcrError extends Error {
  constructor(readonly status: number) {
    super("External reading failed");
  }
}

export async function fetchOcrStatus(signal: AbortSignal): Promise<Status> {
  try {
    const pending = pendingProcessingMode();
    if (pending) await pending;
    signal?.throwIfAborted();
    const response = await fetch(apiUrl("/api/ocr/status"), { signal, cache: "no-store" });
    if (!response.ok) return disabled;
    return OcrStatus.parse(await response.json());
  } catch {
    return disabled;
  }
}

export async function extractExternalOcr(
  input: { blob: Blob; sessionId: string; externalProcessingConsent: true }, signal: AbortSignal,
): Promise<{ result: OcrResult; warnings: OcrWarning[] }> {
  const metadata = OcrMetadata.parse({ sessionId: input.sessionId, externalProcessingConsent: input.externalProcessingConsent });
  signal.throwIfAborted();
  const body = new FormData();
  body.append("metadata", JSON.stringify(metadata));
  body.append("image", input.blob, "document");
  const response = await fetch(apiUrl("/api/ocr/extract"), { method: "POST", body, signal, cache: "no-store" });
  if (!response.ok) throw new ExternalOcrError(response.status);
  const parsed = OcrExtractResponse.parse(await response.json());
  signal.throwIfAborted();
  return {
    result: {
      engine: parsed.engine,
      engineVersion: "prebuilt-read",
      processingPlace: "external",
      languages: [],
      createdAt: new Date().toISOString(),
      lines: parsed.lines.map((line) => ({ ...line, id: crypto.randomUUID() })),
    },
    warnings: [...new Set(parsed.warnings)],
  };
}
