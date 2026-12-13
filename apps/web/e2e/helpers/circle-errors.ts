import type { Page, Response } from "@playwright/test";
import { z } from "zod";

const LINKS = /^\/api\/v1\/subjects\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/links$/i;
const RESOURCE_NOT_FOUND = /^Failed to load resource: the server responded with a status of 404(?: \([^)]*\))?$/;

const EXPECTED_NOT_FOUND = z.strictObject({
  error: z.strictObject({ code: z.literal("NOT_FOUND"), message: z.string().min(1), retryable: z.literal(false) }),
  requestId: z.string().min(1),
});

// On first sign-in SharingSync checks links for both summary and dose sync.
// The fresh profile has no emergency card, so there is no third probe.
// Finish reading both bodies before a hard navigation can invalidate them.
export async function waitForFreshOwnerSync(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const probes: Response[] = [];
  await page.waitForResponse((response) => {
    const url = new URL(response.url());
    if (url.origin !== origin || !LINKS.test(url.pathname) || response.request().method() !== "GET") return false;
    if (probes.length && probes[0].url() !== response.url()) return false;
    if (response.status() !== 404) throw new Error(`Expected unregistered owner links (404), got ${response.status()}`);
    probes.push(response);
    return probes.length === 2;
  }, { timeout: 10_000 });
  for (const response of probes) EXPECTED_NOT_FOUND.parse(await response.json());
}

// A fresh local profile isn't registered until the person consents to sharing.
// The same account route also hides subject existence from non-members. Chromium
// logs these expected 404s as errors even though the app handles them.
export function collectCircleErrors(page: Page): () => Promise<string[]> {
  const errors: { text: string; url?: string }[] = [];
  const expected: Promise<string | null>[] = [];

  page.on("response", (r) => {
    const url = new URL(r.url());
    if (url.origin !== new URL(page.url()).origin || !LINKS.test(url.pathname) ||
        r.status() !== 404 || r.request().method() !== "GET") return;
    expected.push(r.json().then((body: unknown) => {
      return EXPECTED_NOT_FOUND.safeParse(body).success ? r.url() : null;
    }).catch(() => null));
  });
  page.on("pageerror", (e) => errors.push({ text: `pageerror: ${e.message}` }));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    errors.push({
      text: `console: ${message.text()}`,
      url: RESOURCE_NOT_FOUND.test(message.text()) ? message.location().url : undefined,
    });
  });

  return async () => {
    const remaining = new Map<string, number>();
    for (const url of await Promise.all(expected)) {
      if (url) remaining.set(url, (remaining.get(url) ?? 0) + 1);
    }
    return errors.flatMap(({ text, url }) => {
      const matches = url ? remaining.get(url) ?? 0 : 0;
      if (!url || matches === 0) return [text];
      remaining.set(url, matches - 1);
      return [];
    });
  };
}
