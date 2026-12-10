// Every browser call to the speech or account API goes through apiUrl(). The origin is a build-time
// public constant (the Android build points it at the Sva host); it holds no secret.
export type ApiPath = `/api/${string}`;

export const API_PATHS = [
  "/api/health",
  "/api/livez",
  "/api/capabilities",
  "/api/transcribe",
  "/api/speak",
  "/api/extract",
  "/api/intent",
  "/api/question-matches",
] as const satisfies readonly ApiPath[];

export function apiUrl(path: ApiPath): string {
  if (!path.startsWith("/api/")) throw new Error("API paths start with /api/");
  const origin = process.env.NEXT_PUBLIC_SVA_API_ORIGIN ?? "";
  return origin === "" ? path : origin.replace(/\/+$/, "") + path;
}
