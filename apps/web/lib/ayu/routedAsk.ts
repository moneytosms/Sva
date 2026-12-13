// Ask Ayu through an approved external intent route (#364). Runs only when the person
// granted the intent feature for one catalogue route; with no grant the caller uses the
// local path. The urgent check, the length bound and the off-topic filter run on the
// device first, exactly as for askAyu, so urgent words never reach a provider. A failed
// external answer is reported as such: the person chooses to ask again or to use Sva
// without it. Nothing here falls back to the local rules on its own.
import { IntentRequest, type IntentResult } from "@sva/contracts";
import type { Grant } from "@/lib/consent/grants";
import type { LocaleCode } from "@/lib/i18n/types";
import { isUrgent } from "@/lib/plan/urgent";
import { checkQuestion } from "./ask";
import { routedIntent } from "./routedIntent";
import { unsupported } from "./rules";
import { allowedParts, splitRequest } from "./scope";

export type RoutedAsked =
  | { kind: "urgent" }
  | { kind: "invalid"; reason: "empty" | "too_long" }
  // `processors` is empty when Sva's server answered a safety case itself, so no outside name is shown.
  | { kind: "result"; result: IntentResult; processors: string[] }
  | { kind: "no_grant" }
  | { kind: "external_failed" }
  | { kind: "aborted" };

// Grants store the route as `routeId@version` (intentRouteKey); this is the inverse.
export function routeOfGrant(g: Grant): { routeId: string; version: number } | null {
  const at = g.route.lastIndexOf("@");
  if (at <= 0) return null;
  const version = Number(g.route.slice(at + 1));
  return Number.isSafeInteger(version) && version > 0 ? { routeId: g.route.slice(0, at), version } : null;
}

export async function askRouted(
  raw: string, locale: LocaleCode, sessionId: string, g: Grant, signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<RoutedAsked> {
  const checked = checkQuestion(raw);
  if (!checked.ok) return { kind: "invalid", reason: checked.reason };
  if (isUrgent(checked.text)) return { kind: "urgent" };
  // Off-topic parts are dropped on the device, as on the local path, so they are never sent out.
  const allowed = allowedParts(checked.text);
  if (allowed.length === 0) return { kind: "result", result: unsupported("out_of_scope"), processors: [] };
  const utterance = allowed.length === splitRequest(checked.text).length ? checked.text : allowed[0];
  const req = IntentRequest.safeParse({ sessionId, utterance, locale, pending: null, allowed: [] });
  if (!req.success) return { kind: "invalid", reason: "too_long" };
  const route = routeOfGrant(g);
  if (!route) return { kind: "no_grant" };
  const out = await routedIntent(req.data, g, route, signal, fetcher);
  if (signal.aborted) return { kind: "aborted" };
  switch (out.kind) {
    case "no_grant":
      return { kind: "no_grant" };
    case "revoked":
    case "failed":
      return { kind: "external_failed" };
    case "ok": {
      const { result } = out.response;
      if (result.intent === "URGENT_HELP") return { kind: "urgent" };
      const processors = out.meta.processingPlace === "external" ? out.meta.processors.map((p) => p.name) : [];
      return { kind: "result", result, processors };
    }
  }
}
