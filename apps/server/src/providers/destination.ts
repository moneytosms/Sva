import { isIP } from "node:net";

export type DestinationCheck =
  | { ok: true; url: URL }
  | {
      ok: false;
      reason:
        | "not_https"
        | "credentials_in_url"
        | "host_not_approved"
        | "ip_literal"
        | "port_not_allowed"
        | "path_not_approved"
        | "invalid";
    };

export interface ApprovedHost {
  host: string;
  pathPrefix: string;
}

function normalizePathPrefix(rawPrefix: string): string {
  const withLeading = rawPrefix.startsWith("/") ? rawPrefix : `/${rawPrefix}`;
  if (withLeading.length === 1) return "/";
  return withLeading.replace(/\/+$/, "") || "/";
}

function matchesPathPrefix(pathname: string, rawPrefix: string): boolean {
  const prefix = normalizePathPrefix(rawPrefix);
  if (prefix === "/") return true;
  // Require segment boundary so /openai/v1 does not match /openai/v10.
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Parse space-separated "host/pathPrefix" tokens (e.g. "api.groq.com/openai/v1 openrouter.ai/api/v1").
 * Returns an empty list when unset or blank so nothing is approved by default.
 */
export function parseApprovedHosts(raw: string | undefined): Array<{ host: string; pathPrefix: string }> {
  if (!raw) return [];
  const entries: ApprovedHost[] = [];
  for (const token of raw.trim().split(/[\s,]+/)) {
    if (!token || token.includes("://")) continue;
    const slash = token.indexOf("/");
    const host = (slash === -1 ? token : token.slice(0, slash)).toLowerCase();
    if (!host) continue;
    const pathPrefix = slash === -1 ? "/" : normalizePathPrefix(token.slice(slash));
    entries.push({ host, pathPrefix });
  }
  return entries;
}

/**
 * Validate a provider base URL against the operator-approved host and path-prefix allowlist.
 * Pure string/URL check only; DNS resolution and redirect blocking happen at request time.
 */
export function checkDestination(raw: string, approved: Array<{ host: string; pathPrefix: string }>): DestinationCheck {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (url.protocol !== "https:") {
    return { ok: false, reason: "not_https" };
  }
  if (url.username !== "" || url.password !== "") {
    return { ok: false, reason: "credentials_in_url" };
  }
  // Reject empty trailing '?' or '#' as well as populated search/hash.
  if (url.search !== "" || url.hash !== "" || url.href.includes("?") || url.href.includes("#")) {
    return { ok: false, reason: "invalid" };
  }
  if (url.port !== "") {
    return { ok: false, reason: "port_not_allowed" };
  }

  const hostname = url.hostname.toLowerCase();
  // WHATWG URL wraps IPv6 literals in brackets (e.g. "[::1]"), which net.isIP does not accept.
  const bareHost = hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
  if (!bareHost || isIP(bareHost) !== 0) {
    return { ok: false, reason: "ip_literal" };
  }

  const hostMatches = approved.filter((entry) => entry.host.toLowerCase() === hostname);
  if (hostMatches.length === 0) {
    return { ok: false, reason: "host_not_approved" };
  }

  if (!hostMatches.some((entry) => matchesPathPrefix(url.pathname, entry.pathPrefix))) {
    return { ok: false, reason: "path_not_approved" };
  }

  return { ok: true, url };
}
