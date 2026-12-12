import { describe, expect, it } from "vitest";
import { checkDestination, parseApprovedHosts } from "../src/providers/destination";

describe("parseApprovedHosts", () => {
  it("returns empty array when env is unset or blank so nothing is approved by default", () => {
    expect(parseApprovedHosts(undefined)).toEqual([]);
    expect(parseApprovedHosts("")).toEqual([]);
    expect(parseApprovedHosts("   \t\n  ")).toEqual([]);
  });

  it("parses space-separated host and path prefix entries", () => {
    expect(parseApprovedHosts("api.groq.com/openai/v1 openrouter.ai/api/v1")).toEqual([
      { host: "api.groq.com", pathPrefix: "/openai/v1" },
      { host: "openrouter.ai", pathPrefix: "/api/v1" },
    ]);
  });

  it("lowercases hosts and normalizes trailing slashes", () => {
    expect(parseApprovedHosts("API.GROQ.COM/openai/v1/ example.org")).toEqual([
      { host: "api.groq.com", pathPrefix: "/openai/v1" },
      { host: "example.org", pathPrefix: "/" },
    ]);
  });
});

describe("checkDestination", () => {
  const approved = parseApprovedHosts("api.groq.com/openai/v1");

  it("accepts approved https destinations and subpaths", () => {
    const exact = checkDestination("https://api.groq.com/openai/v1", approved);
    expect(exact.ok).toBe(true);
    if (exact.ok) {
      expect(exact.url.href).toBe("https://api.groq.com/openai/v1");
    }

    expect(checkDestination("https://api.groq.com/openai/v1/", approved).ok).toBe(true);
    expect(checkDestination("https://api.groq.com/openai/v1/chat/completions", approved).ok).toBe(true);
    expect(checkDestination("https://API.GROQ.COM/openai/v1", approved).ok).toBe(true);
  });

  it("rejects non-https schemes", () => {
    expect(checkDestination("http://api.groq.com/openai/v1", approved)).toEqual({
      ok: false,
      reason: "not_https",
    });
  });

  it("rejects embedded credentials", () => {
    expect(checkDestination("https://user:pw@api.groq.com/openai/v1", approved)).toEqual({
      ok: false,
      reason: "credentials_in_url",
    });
    expect(checkDestination("https://user@api.groq.com/openai/v1", approved)).toEqual({
      ok: false,
      reason: "credentials_in_url",
    });
  });

  it("rejects explicit non-default ports", () => {
    expect(checkDestination("https://api.groq.com:8443/openai/v1", approved)).toEqual({
      ok: false,
      reason: "port_not_allowed",
    });
  });

  it("rejects IPv4 and IPv6 literals", () => {
    expect(checkDestination("https://169.254.169.254/latest", approved)).toEqual({
      ok: false,
      reason: "ip_literal",
    });
    expect(checkDestination("https://[::1]/x", approved)).toEqual({
      ok: false,
      reason: "ip_literal",
    });
    expect(checkDestination("https://127.0.0.1/x", approved)).toEqual({
      ok: false,
      reason: "ip_literal",
    });
    expect(checkDestination("https://[::ffff:127.0.0.1]/x", approved)).toEqual({
      ok: false,
      reason: "ip_literal",
    });
  });

  it("rejects unapproved hosts", () => {
    expect(checkDestination("https://api.groq.com.evil.test/openai/v1", approved)).toEqual({
      ok: false,
      reason: "host_not_approved",
    });
    expect(checkDestination("https://localhost/x", approved)).toEqual({
      ok: false,
      reason: "host_not_approved",
    });
    expect(checkDestination("https://api.groq.com./openai/v1", approved)).toEqual({
      ok: false,
      reason: "host_not_approved",
    });
    expect(checkDestination("https://api.groq.com/openai/v1", parseApprovedHosts(undefined))).toEqual({
      ok: false,
      reason: "host_not_approved",
    });
  });

  it("rejects unapproved paths and path traversal", () => {
    expect(checkDestination("https://api.groq.com/other", approved)).toEqual({
      ok: false,
      reason: "path_not_approved",
    });
    expect(checkDestination("https://api.groq.com/openai/v10", approved)).toEqual({
      ok: false,
      reason: "path_not_approved",
    });
    expect(checkDestination("https://api.groq.com/openai/v1/../../x", approved)).toEqual({
      ok: false,
      reason: "path_not_approved",
    });
    expect(checkDestination("https://api.groq.com/openai/v1/%2e%2e/%2e%2e/x", approved)).toEqual({
      ok: false,
      reason: "path_not_approved",
    });
  });

  it("rejects invalid URLs and query strings or fragments", () => {
    expect(checkDestination("not a url", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(checkDestination("", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(checkDestination("https://api.groq.com/openai/v1?a=1", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(checkDestination("https://api.groq.com/openai/v1#frag", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(checkDestination("https://api.groq.com/openai/v1?", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(checkDestination("https://api.groq.com/openai/v1#", approved)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });
});
