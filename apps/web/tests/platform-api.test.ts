import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

async function load() {
  vi.resetModules();
  return import("../lib/platform/api");
}

describe("apiUrl", () => {
  it("returns the path unchanged when no origin is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SVA_API_ORIGIN", "");
    expect((await load()).apiUrl("/api/health")).toBe("/api/health");
  });

  it("returns the path unchanged when the variable is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SVA_API_ORIGIN", undefined);
    expect((await load()).apiUrl("/api/speak")).toBe("/api/speak");
  });

  it("prefixes the origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_SVA_API_ORIGIN", "https://sva.example");
    expect((await load()).apiUrl("/api/transcribe")).toBe("https://sva.example/api/transcribe");
  });

  it("drops trailing slashes from the origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_SVA_API_ORIGIN", "https://sva.example//");
    expect((await load()).apiUrl("/api/intent")).toBe("https://sva.example/api/intent");
  });

  it("throws for a path outside /api/", async () => {
    const { apiUrl } = await load();
    expect(() => apiUrl("/v1/speak" as never)).toThrow();
    expect(() => apiUrl("api/speak" as never)).toThrow();
  });

  it("lists the speech API paths the browser calls", async () => {
    const { API_PATHS } = await load();
    expect([...API_PATHS].sort()).toEqual(
      ["/api/capabilities", "/api/extract", "/api/health", "/api/intent", "/api/livez", "/api/question-matches", "/api/speak", "/api/transcribe"],
    );
  });
});
