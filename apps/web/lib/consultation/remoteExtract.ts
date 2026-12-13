// Optional cloud extraction for one visit (#366). Sent only after the person previews
// the exact text and presses Send, and only with a current extraction grant for the
// same catalogue route and version. The reply is untrusted: every proposal is checked
// again here against the local transcript text with cpSlice, and anything that does
// not match is dropped. A proposal is only ever a suggestion for review; this file
// never writes a record, verifies a field or activates anything.
import {
  cpSlice, type ExtractRequest, type Proposal, proposalEvidence, proposalFields,
  RoutedExtractRequest, RoutedExtractResponse,
} from "@sva/contracts";
import type { z } from "zod";
import { intentRouteKey } from "@/lib/ayu/routedIntent";
import { type Grant, stillValid, subscribe } from "@/lib/consent/grants";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";

export type ExtractRoute = { routeId: string; version: number };

// The same `routeId@version` key as the intent grant: a changed processor list needs a new choice.
export const extractRouteKey = (route: ExtractRoute) => intentRouteKey(route);

export type RemoteExtractOutcome =
  | { kind: "ok"; proposals: Proposal[]; dropped: number; processors: string[] }
  | { kind: "no_grant" }
  | { kind: "revoked" }
  | { kind: "failed" };

// True when the evidence names a segment of this revision and its quote is exactly the local text there.
function spanMatches(e: { segmentId: string; revision: number; startChar: number; endChar: number; quote: string },
  revision: number, texts: Map<string, string>): boolean {
  const text = texts.get(e.segmentId);
  return text !== undefined && e.revision === revision && e.startChar < e.endChar &&
    e.endChar <= Array.from(text).length && cpSlice(text, e.startChar, e.endChar) === e.quote;
}

// Free-text values are copied from the transcript, so they must appear in their own quote;
// anything else was invented. Dates, times and frequencies are normalised values whose
// quote is shown beside them, so only their evidence span is checked.
const TEXT_FIELDS = new Set(["name", "facility", "metric", "timing"]);
function valuesInQuotes(p: Proposal): boolean {
  if (p.kind === "note") return p.evidence.quote.includes(p.text);
  return proposalFields(p).every(([key, f]) => {
    if (f.status !== "present") return true;
    if (!f.evidence || f.origin !== "extraction") return false;
    const v = f.value;
    if (TEXT_FIELDS.has(key)) return typeof v === "string" && f.evidence.quote.includes(v);
    if (v && typeof v === "object" && "raw" in v && typeof v.raw === "string") return f.evidence.quote.includes(v.raw);
    return true;
  });
}

export function checkRemote(req: z.infer<typeof ExtractRequest>, proposals: Proposal[]): { proposals: Proposal[]; dropped: number } {
  const texts = new Map(req.segments.map((s) => [s.id, s.text]));
  const ok = proposals.filter((p) => {
    const spans = proposalEvidence(p);
    return spans.length > 0 && spans.every((e) => spanMatches(e, req.revision, texts)) && valuesInQuotes(p);
  });
  return { proposals: ok, dropped: proposals.length - ok.length };
}

export async function remoteExtract(
  req: z.infer<typeof ExtractRequest>, grant: Grant | null, route: ExtractRoute, signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<RemoteExtractOutcome> {
  if (!grant || grant.feature !== "extraction" || grant.route !== extractRouteKey(route) || !stillValid(grant)) {
    return { kind: "no_grant" };
  }
  const input = RoutedExtractRequest.safeParse({
    request: req,
    binding: {
      grantId: grant.id, feature: grant.feature, noticeVersion: grant.noticeVersion,
      routeId: route.routeId, routeVersion: route.version,
    },
  });
  if (!input.success) return { kind: "failed" };

  const controller = new AbortController();
  const abort = () => controller.abort();
  const cancelled = () => signal.aborted || controller.signal.aborted || !stillValid(grant);
  const unsubscribe = subscribe(() => { if (!stillValid(grant)) abort(); });
  signal.addEventListener("abort", abort, { once: true });
  try {
    const startup = pendingProcessingMode();
    if (startup) await startup;
    if (cancelled()) return { kind: "revoked" };
    if (currentMode() !== "connected") return { kind: "failed" };
    const res = await fetcher(apiUrl("/api/extract/routed"), {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(input.data), signal: controller.signal, cache: "no-store", redirect: "error",
    });
    if (cancelled()) return { kind: "revoked" };
    const body: unknown = await res.json().catch(() => null);
    if (cancelled()) return { kind: "revoked" };
    if (res.status !== 200) return { kind: "failed" };
    let sanitizedBody: unknown = body;
    if (body && typeof body === "object" && !Array.isArray(body)) {
      const b = body as Record<string, unknown>;
      if (b.response && typeof b.response === "object" && !Array.isArray(b.response)) {
        const r = { ...(b.response as Record<string, unknown>) };
        delete r.advice;
        delete r.questions;
        delete r.offTopicSegmentIds;
        sanitizedBody = { ...b, response: r };
      }
    }
    const parsed = RoutedExtractResponse.safeParse(sanitizedBody);
    if (!parsed.success) return { kind: "failed" };
    const { response, meta } = parsed.data;
    if (meta.routeId !== route.routeId || meta.routeVersion !== route.version || response.revision !== req.revision) {
      return { kind: "failed" };
    }
    return { kind: "ok", ...checkRemote(req, response.candidates), processors: meta.processors.map((p) => p.name) };
  } catch {
    return cancelled() ? { kind: "revoked" } : { kind: "failed" };
  } finally {
    unsubscribe();
    signal.removeEventListener("abort", abort);
  }
}
