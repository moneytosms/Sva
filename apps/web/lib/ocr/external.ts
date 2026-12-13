import { OcrExtractResponse, OcrMetadata, OcrStatus } from "@sva/contracts";
import type { OcrResult } from "@/lib/db/documents";
import { stillValid, subscribe, type Grant } from "@/lib/consent/grants";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";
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
  input: { blob: Blob; sessionId: string; profileId: string; grant: Grant }, signal: AbortSignal,
): Promise<{ result: OcrResult; warnings: OcrWarning[] }> {
  // The session UUID carries no profile information. Compare the document owner
  // separately; only the original two metadata fields go over the wire.
  const { grant } = input;
  if (!grant || grant.feature !== "ocr" || grant.profileId !== input.profileId ||
      grant.route !== "azure-document-intelligence" || grant.noticeVersion !== 1 ||
      !stillValid(grant) || currentMode() !== "connected") throw new ExternalOcrError(403);
  const metadata = OcrMetadata.parse({ sessionId: input.sessionId, externalProcessingConsent: true });
  signal.throwIfAborted();
  const body = new FormData();
  body.append("metadata", JSON.stringify(metadata));
  body.append("image", input.blob, "document");
  const revoked = new AbortController();
  const unsubscribe = subscribe(() => {
    if (!stillValid(grant)) revoked.abort();
  });
  const transfer = AbortSignal.any([signal, revoked.signal]);
  let parsed: ReturnType<typeof OcrExtractResponse.parse>;
  try {
    const response = await fetch(apiUrl("/api/ocr/extract"), { method: "POST", body, signal: transfer, cache: "no-store" });
    transfer.throwIfAborted();
    if (!response.ok) throw new ExternalOcrError(response.status);
    parsed = OcrExtractResponse.parse(await response.json());
    transfer.throwIfAborted();
  } catch (error) {
    if (!stillValid(grant)) throw new ExternalOcrError(499);
    throw error;
  } finally {
    unsubscribe();
  }
  if (!stillValid(grant) || currentMode() !== "connected") throw new ExternalOcrError(499);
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
