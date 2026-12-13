import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminProviderRoute } from "@sva/contracts";
import { setToken, clearToken } from "@/lib/account/token";
import { createT } from "@/lib/i18n/t";
import { loadProviders, ProviderRow, providerError, rotateCredential } from "@/components/admin/AdminProviders";
import fixtures from "../../../contracts/ts/tests/fixtures/server/AdminProviderRoute.json";

vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const route = AdminProviderRoute.parse({ ...fixtures.cases[0].data, status: "disabled" });
const render = (row = route) => renderToStaticMarkup(<ProviderRow route={row} busy={false} run={vi.fn()} />);
const fetchMock = vi.fn();
beforeEach(async () => {
  vi.stubGlobal("fetch", fetchMock.mockReset());
  await setToken("synthetic-token");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await clearToken();
});

it("renders validated provider metadata and gates enable on the current snapshot", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ routes: [route] }));
  const result = await loadProviders();
  if (!result.ok) throw new Error(result.code);
  const html = render(result.data.routes[0]);
  expect(html).toContain(route.name);
  expect(html).toContain("140 ms");
  expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Enable/);
  for (const row of [
    { ...route, version: 2, lastProbe: null },
    { ...route, hasCredential: false },
    { ...route, policy: { ...route.policy, reviewedOn: null } },
    { ...route, lastProbe: { ...route.lastProbe!, code: "auth_failed" as const, ok: false } },
  ]) expect(render(row)).toMatch(/<button[^>]*disabled[^>]*>Enable/);
});

it("clears a write-only key synchronously, even on failure, without showing server text", async () => {
  const input = { value: "synthetic-secret" } as HTMLInputElement;
  fetchMock.mockResolvedValueOnce(Response.json({ message: "synthetic-secret" }, { status: 429 }));
  const pending = rotateCredential(route.id, input);
  expect(input.value).toBe("");
  const result = await pending;
  if (!result || result.ok) throw new Error("Expected a safe failure");
  expect(fetchMock).toHaveBeenCalledWith(`/api/v1/admin/providers/${route.id}/credential`,
    expect.objectContaining({ method: "PUT", body: JSON.stringify({ key: "synthetic-secret" }) }));
  expect(providerError(result.code)).toBe("admin.providers.wait");
  expect(JSON.stringify(result)).not.toContain("synthetic-secret");
  const html = render();
  expect(html).toMatch(/type="password"[^>]*autoComplete="off"/i);
  expect(html).not.toContain("synthetic-secret");
  input.value = "\n";
  expect(rotateCredential(route.id, input)).toBeNull();
  expect(input.value).toBe("");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("rejects any credential echoed in a list response and accepts only an empty rotation response", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ routes: [{ ...route, key: "synthetic-secret" }] }));
  expect(await loadProviders()).toMatchObject({ ok: false, code: "BAD_RESPONSE" });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  const input = { value: "synthetic-secret" } as HTMLInputElement;
  expect((await rotateCredential(route.id, input))?.ok).toBe(true);
  expect(input.value).toBe("");
});
