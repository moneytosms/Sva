import { isNative } from "@/lib/platform/runtime";

export type ShareKind = "image" | "pdf" | "text";

export type SharePayload = {
  title: string;
  text: string;
  blob?: Blob;
  filename?: string;
};

export type ShareResult = "shared" | "downloaded" | "copied" | "cancelled";

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}

export async function shareCard(kind: ShareKind, payload: SharePayload): Promise<ShareResult> {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const fallbackName = payload.filename ?? (kind === "pdf" ? "emergency-card.pdf" : kind === "image" ? "emergency-card.png" : "emergency-card.txt");

  if (kind === "image" || kind === "pdf") {
    if (!payload.blob) {
      throw new Error("Missing card file to share.");
    }
    if (isNative()) {
      const { shareNativeFile } = await import("@/lib/platform/share.native");
      return shareNativeFile(payload.blob, kind, payload.title);
    }
    if (nav && typeof nav.share === "function") {
      const mimeType = payload.blob.type || (kind === "pdf" ? "application/pdf" : "image/png");
      const file = new File([payload.blob], fallbackName, { type: mimeType });
      const data: ShareData = { title: payload.title, files: [file] };
      if (!nav.canShare || nav.canShare(data)) {
        try {
          await nav.share(data);
          return "shared";
        } catch (error) {
          if (isAbortError(error)) return "cancelled";
        }
      }
    }
    downloadBlob(payload.blob, fallbackName);
    return "downloaded";
  }

  if (nav && typeof nav.share === "function") {
    try {
      await nav.share({ title: payload.title, text: payload.text });
      return "shared";
    } catch (error) {
      if (isAbortError(error)) return "cancelled";
    }
  }

  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(payload.text);
      return "copied";
    } catch {
      // Fall back to plain text file download when clipboard permission is denied.
    }
  }

  downloadBlob(new Blob([payload.text], { type: "text/plain;charset=utf-8" }), fallbackName);
  return "downloaded";
}
