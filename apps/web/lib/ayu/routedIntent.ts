import { IntentRequest, ProviderCatalogue, RoutedIntentRequest, RoutedIntentResponse } from "@sva/contracts";
import { z } from "zod";
import { type Grant, stillValid, subscribe } from "@/lib/consent/grants";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";

type Route = { routeId: string; version: number };

// A changed processor list requires a fresh choice, even for the same route ID.
export const intentRouteKey = (route: Route) => `${route.routeId}@${route.version}`;

export type RoutedIntentOutcome =
  | ({ kind: "ok" } & z.infer<typeof RoutedIntentResponse>)
  | { kind: "no_grant" }
  | { kind: "revoked" }
  | { kind: "failed"; code: string };

// The endpoint has a narrower error vocabulary than the general speech API.
// Never surface a provider's arbitrary response text, even as an error code.
const Failure = z.strictObject({
  requestId: z.uuid(),
  error: z.strictObject({
    code: z.enum(["STALE_ROUTE", "ROUTE_UNAVAILABLE", "CONSENT_REQUIRED", "PROVIDER_TIMEOUT",
      "PROVIDER_UNAVAILABLE", "SCHEMA_INVALID", "POLICY_BLOCKED", "PAYLOAD_TOO_LARGE"]),
    message: z.string(),
    retryable: z.boolean(),
  }),
});

export async function routedIntent(
  req: z.infer<typeof IntentRequest>, grant: Grant | null, route: Route, signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<RoutedIntentOutcome> {
  if (!grant || grant.feature !== "intent" || grant.route !== intentRouteKey(route) || !stillValid(grant)) {
    return { kind: "no_grant" };
  }
  const input = RoutedIntentRequest.safeParse({
    request: req,
    binding: {
      grantId: grant.id, feature: grant.feature, noticeVersion: grant.noticeVersion,
      routeId: route.routeId, routeVersion: route.version,
    },
  });
  if (!input.success) return { kind: "failed", code: "SCHEMA_INVALID" };

  const controller = new AbortController();
  const abort = () => controller.abort();
  const cancelled = () => signal.aborted || controller.signal.aborted || !stillValid(grant);
  const unsubscribe = subscribe(() => { if (!stillValid(grant)) abort(); });
  signal.addEventListener("abort", abort, { once: true });
  try {
    const startup = pendingProcessingMode();
    if (startup) await startup;
    if (cancelled()) return { kind: "revoked" };
    if (currentMode() !== "connected") return { kind: "failed", code: "DEVICE_ONLY" };
    const res = await fetcher(apiUrl("/api/intent/routed"), {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(input.data), signal: controller.signal, cache: "no-store", redirect: "error",
    });
    if (cancelled()) return { kind: "revoked" };
    const body: unknown = await res.json().catch(() => null);
    if (cancelled() || currentMode() !== "connected") return { kind: "revoked" };
    if (res.status !== 200) {
      const failure = Failure.safeParse(body);
      return { kind: "failed", code: failure.success ? failure.data.error.code : "REQUEST_FAILED" };
    }
    const result = RoutedIntentResponse.safeParse(body);
    if (!result.success) return { kind: "failed", code: "SCHEMA_INVALID" };
    const { meta } = result.data;
    const { binding } = input.data;
    // Server-only safety responses intentionally have no external route.
    if (meta.processingPlace === "external" &&
        (meta.routeId !== binding.routeId || meta.routeVersion !== binding.routeVersion)) {
      return { kind: "failed", code: "STALE_ROUTE" };
    }
    return { kind: "ok", ...result.data };
  } catch {
    return cancelled() ? { kind: "revoked" } : { kind: "failed", code: "REQUEST_FAILED" };
  } finally {
    unsubscribe();
    signal.removeEventListener("abort", abort);
  }
}

export async function fetchCatalogue(
  signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<z.infer<typeof ProviderCatalogue> | null> {
  try {
    const startup = pendingProcessingMode();
    if (startup) await startup;
    if (signal.aborted || currentMode() !== "connected") return null;
    const res = await fetcher(apiUrl("/api/capabilities/catalogue"), { signal, cache: "no-store", redirect: "error" });
    if (res.status !== 200) return null;
    const catalogue = ProviderCatalogue.safeParse(await res.json());
    return !signal.aborted && currentMode() === "connected" && catalogue.success ? catalogue.data : null;
  } catch {
    return null;
  }
}
