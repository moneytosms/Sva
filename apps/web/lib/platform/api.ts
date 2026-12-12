import { DeviceOnlyError, currentMode, noteBlocked } from "../processing/mode";

// Every browser call to the speech API goes through apiUrl(). Same-origin by
// default; the Android build sets NEXT_PUBLIC_SVA_API_ORIGIN at build time. It is
// a public build-time constant and holds no secret.
export type ApiPath = `/api/${string}`;

// Speech-API paths the browser calls today. The service-worker test checks this list.
export const API_PATHS = [
  "/api/health",
  "/api/livez",
  "/api/capabilities",
  "/api/transcribe",
  "/api/speak",
  "/api/extract",
  "/api/intent",
  "/api/question-matches",
  "/api/guides/answer",
  "/api/ocr/status",
  "/api/ocr/extract",
] as const;

// The env read stays a literal expression so Next inlines it at build time.
export function apiUrl(path: ApiPath): string {
  if (!path.startsWith("/api/")) throw new Error(`apiUrl: path must start with /api/: ${path}`);
  if (currentMode() === "device_only") {
    noteBlocked();
    throw new DeviceOnlyError(path);
  }
  const origin = process.env.NEXT_PUBLIC_SVA_API_ORIGIN;
  if (!origin) return path;
  return origin.replace(/\/+$/, "") + path;
}
