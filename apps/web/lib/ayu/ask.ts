// One question to Ayu (#19), typed or transcribed. Both paths run the same
// steps: trim and bound the text, check explicit urgent statements on the
// device before any request, refuse off-topic text there too, validate the IntentRequest contract, then ask the
// stateless API. If the local host cannot be reached, the client copy of the
// same bounded rules answers instead and the result says so.
import { cpLen, ErrorEnvelope, IntentRequest, type IntentResult, IntentResponse } from "@sva/contracts";
import type { LocaleCode } from "@/lib/db/profiles";
import { apiUrl } from "@/lib/platform/api";
import { isUrgent } from "@/lib/plan/urgent";
import { classify, unsupported } from "./rules";
import { allowedParts, splitRequest } from "./scope";

export const MAX_QUESTION_CHARS = 500;

export type Asked =
  | { kind: "urgent" }
  | { kind: "result"; result: IntentResult; offline: boolean }
  | { kind: "invalid"; reason: "empty" | "too_long" }
  | { kind: "failed" }
  | { kind: "aborted" };

export type AskDeps = { fetch: typeof fetch };

// Codes that mean the host or its rules could not be reached, not that the question was bad.
const UNREACHABLE = new Set(["PROVIDER_UNAVAILABLE", "PROVIDER_TIMEOUT"]);

export function checkQuestion(raw: string): { ok: true; text: string } | { ok: false; reason: "empty" | "too_long" } {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length === 0) return { ok: false, reason: "empty" };
  if (cpLen(text) > MAX_QUESTION_CHARS) return { ok: false, reason: "too_long" };
  return { ok: true, text };
}

// A spoken command becomes one line of text; it then runs the same steps as typing.
export const commandText = (t: { segments: { text: string }[] }) => t.segments.map((s) => s.text).join(" ");

// A typed question is what the box shows when Ask is pressed. The element's own value wins over
// React state, which can lag after a paste into a box the voice result had filled (#32).
export const typedQuestion = (field: { value: string } | null, state: string) => (field ? field.value : state).trim();

// A voice result fills and asks only if the box was not edited after Speak; a typed or pasted
// question replaces the spoken one, so a late transcript never overwrites it (#32).
export const voiceQuestion = (heard: string, editedSinceSpeak: boolean): string | null => (editedSinceSpeak ? null : heard);

export async function askAyu(raw: string, locale: LocaleCode, sessionId: string, signal: AbortSignal, deps: AskDeps): Promise<Asked> {
  const checked = checkQuestion(raw);
  if (!checked.ok) return { kind: "invalid", reason: checked.reason };
  if (isUrgent(checked.text)) return { kind: "urgent" };
  // Urgent is checked on the whole text above; only health text goes any further.
  const allowed = allowedParts(checked.text);
  if (allowed.length === 0) return { kind: "result", result: unsupported("out_of_scope"), offline: true };
  // A split is only used to drop something: "medicines and tablets" stays one question.
  const utterance = allowed.length === splitRequest(checked.text).length ? checked.text : allowed[0];
  const req = IntentRequest.safeParse({ sessionId, utterance, locale, pending: null, allowed: [] });
  if (!req.success) return { kind: "invalid", reason: "too_long" };
  const offline = (): Asked => ({ kind: "result", result: classify(utterance), offline: true });
  let status: number;
  let body: unknown;
  try {
    const r = await deps.fetch(apiUrl("/api/intent"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req.data),
      signal,
    });
    status = r.status;
    body = await r.json().catch(() => null);
  } catch {
    return signal.aborted ? { kind: "aborted" } : offline();
  }
  if (signal.aborted) return { kind: "aborted" };
  if (status === 200) {
    const ok = IntentResponse.safeParse(body);
    if (!ok.success) return { kind: "failed" };
    return ok.data.result.intent === "URGENT_HELP" ? { kind: "urgent" } : { kind: "result", result: ok.data.result, offline: false };
  }
  const env = ErrorEnvelope.safeParse(body);
  if (env.success && UNREACHABLE.has(env.data.error.code)) return offline();
  return { kind: "failed" };
}
