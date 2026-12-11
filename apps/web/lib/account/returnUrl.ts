// Same-origin relative paths only: "/x" yes, "//evil.test" and "https://..." no. Backslashes are
// refused too because browsers treat "/\evil.test" like "//evil.test".
export function safeNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  return raw;
}

export const signInHref = (path: string): string => `/account?next=${encodeURIComponent(path)}`;
