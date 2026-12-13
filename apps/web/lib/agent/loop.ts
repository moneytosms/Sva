// One voice turn: fast path first, else the model through /api/agent/turn. Tools run here,
// on local data. History lives in memory for one voice session and one profile.
import type { useProfiles } from "@/components/ProfileProvider";
import { classify } from "@/lib/ayu/rules";
import { normalizeCommand } from "@/lib/ayu/visitWalkthrough";
import { createT } from "@/lib/i18n/t";
import { isUrgent } from "@/lib/plan/urgent";
import type { LocaleCode } from "@/lib/i18n/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, DeviceOnlyError, pendingProcessingMode } from "@/lib/processing/mode";
import { type Session, type SessionManager, StaleSessionError } from "@/lib/session/session";
import { hasAgentConsent } from "./consent";
import { AGENT_MAX_CONTENT, AGENT_MAX_MESSAGES, type AgentMessage, type AgentToolCall, type AgentToolName, type AgentTurnRequest, AgentTurnResponse } from "./contract";
import { RECORDS_CHANGED } from "./events";
import { fastPath } from "./fastpath";
import { type AgentCard, type AgentLocale, type AgentRepos, type ConfirmCard, registeredTools, toolFor, type ToolContext, type ToolResult } from "./registry";

export type AgentEvent =
  | { type: "thinking" }
  | { type: "tool"; name: AgentToolName; summary: string }
  | { type: "confirm"; card: ConfirmCard }
  | { type: "card"; card: AgentCard }
  | { type: "say"; text: string }
  | { type: "urgent" }
  | { type: "unavailable"; reason: "consent" | "provider" | "timeout" | "credits" | "device_only" };

export type AgentMemory = {
  sessionId: string | null;
  messages: AgentMessage[];
  cache: Map<string, ToolResult>;
  // Set while a write tool waits for the person's yes or no.
  pending: ((yes: boolean) => void) | null;
  unsubscribe: (() => void) | null;
};

export const createAgentMemory = (): AgentMemory => ({ sessionId: null, messages: [], cache: new Map(), pending: null, unsubscribe: null });

// The Yes and No buttons call this; spoken answers go through runAgentTurn.
export function answerConfirm(memory: AgentMemory, yes: boolean): void {
  const resolve = memory.pending;
  memory.pending = null;
  resolve?.(yes);
}

export type AgentDeps = {
  session: SessionManager;
  memory: AgentMemory;
  profile: { locale: LocaleCode; timezone: string };
  // Pass the useProfiles() value.
  repos: AgentRepos;
  setLocale: ReturnType<typeof useProfiles>["setLocale"];
  fetch?: typeof fetch;
};

const MAX_HOPS = 4;
// Prod caps the model at 12 s server side; the loopback dev proxy (agy) needs up to ~30 s.
const TIMEOUT_MS = 35_000;

const SHORT: Record<LocaleCode, AgentLocale> = { "en-IN": "en", "hi-IN": "hi", "ml-IN": "ml" };

const LABEL: Partial<Record<AgentToolName, MessageKey>> = {
  read_today: "agent.tool.today",
  read_medicines: "agent.tool.medicines",
  log_dose: "agent.tool.logDose",
  find_places: "agent.tool.places",
  navigate: "agent.tool.navigate",
  read_visit_summary: "agent.tool.summary",
  schedule_test_reminder: "agent.tool.reminder",
};

const YES = /^(?:yes|yeah|yes save it|save it|confirm|correct|ok|okay|हाँ|हां|जी हाँ|जी हां|ശരി|അതെ|ഉവ്വ്)$/u;
const NO = /^(?:no|nope|cancel|don t|do not|wrong|नहीं|ना|അല്ല|വേണ്ട|ഇല്ല)$/u;

// Oldest messages go first; a request never starts with a reply or an orphan tool result.
function trim(messages: AgentMessage[]): AgentMessage[] {
  let out = messages.slice(-AGENT_MAX_MESSAGES);
  const first = out.findIndex((m) => m.role === "user");
  out = first > 0 ? out.slice(first) : out;
  return out;
}

// Every string in the arguments, model-supplied ones included.
const urgentIn = (v: unknown): boolean =>
  typeof v === "string" ? isUrgent(v) : typeof v === "object" && v !== null && Object.values(v).some(urgentIn);

class Urgent extends Error {}

const toolContent = (result: ToolResult) => {
  const json = JSON.stringify(result.forModel);
  return json.length <= AGENT_MAX_CONTENT ? json : JSON.stringify({ truncated: true });
};

function prepare(deps: AgentDeps, s: Session) {
  const m = deps.memory;
  if (m.sessionId !== s.id) {
    answerConfirm(m, false);
    m.sessionId = s.id;
    m.messages = [];
    m.cache.clear();
  }
  // Writes made elsewhere in the app also make cached reads stale.
  m.unsubscribe ??= deps.session.onCommit(() => m.cache.clear());
}

export async function* runAgentTurn(utterance: string, deps: AgentDeps): AsyncIterable<AgentEvent> {
  const s = deps.session.current();
  if (s.profileId === null) return;
  const profileId = s.profileId;
  const memory = deps.memory;
  prepare(deps, s);
  const text = utterance.replace(/\s+/g, " ").trim().slice(0, AGENT_MAX_CONTENT);
  if (!text) return;
  const locale = SHORT[deps.profile.locale];
  const t = createT(locale);
  const direct = fastPath(utterance, locale);
  if (memory.pending) {
    const said = normalizeCommand(text);
    if (direct !== "urgent" && (YES.test(said) || NO.test(said))) {
      answerConfirm(memory, YES.test(said));
      return;
    }
    answerConfirm(memory, false);
  }
  if (direct === "urgent") {
    yield { type: "urgent" };
    return;
  }

  const turn: AgentMessage[] = [{ role: "user", content: text }];
  const done = (say: string): AgentEvent => {
    turn.push({ role: "assistant", content: say.slice(0, AGENT_MAX_CONTENT) });
    memory.messages = trim([...memory.messages, ...turn]);
    return { type: "say", text: say };
  };

  // Runs one call, surfacing its confirm card while the handler waits.
  async function* run(call: AgentToolCall): AsyncGenerator<AgentEvent, ToolResult> {
    if (urgentIn(call.args)) throw new Urgent();
    const tool = toolFor(call.name);
    if (!tool) return { forModel: { error: "not_available" }, say: t("agent.notAvailable") };
    const key = `${locale}:${call.name}:${JSON.stringify(call.args)}:${Math.floor(Date.now() / 60_000)}`;
    const hit = tool.write ? undefined : memory.cache.get(key);
    yield { type: "tool", name: call.name, summary: t(LABEL[call.name] ?? "agent.tool.other") };
    if (hit) {
      if (hit.urgent) throw new Urgent();
      return hit;
    }

    let asked: ((card: ConfirmCard) => void) | null = null;
    const nextCard = () => new Promise<ConfirmCard>((resolve) => { asked = resolve; });
    let card = nextCard();
    const ctx: ToolContext = {
      profileId,
      locale,
      signal: s.signal,
      guard: (p) => deps.session.guard(s, p),
      confirm: (c) => new Promise<boolean>((resolve) => {
        if (s.signal.aborted) return resolve(false);
        const stop = () => answerConfirm(memory, false);
        s.signal.addEventListener("abort", stop, { once: true });
        memory.pending = (yes) => {
          s.signal.removeEventListener("abort", stop);
          resolve(yes);
        };
        asked?.(c);
      }),
      repos: deps.repos,
      timeZone: deps.profile.timezone,
      originalUtterance: utterance,
      commit: async (write) => {
        const value = await deps.session.commit(s, write);
        if (typeof window !== "undefined") window.dispatchEvent(new Event(RECORDS_CHANGED));
        return value;
      },
      setLocale: deps.setLocale,
    };
    const running = tool.handler(call.args, ctx);
    // A rejection is handled by the race below even if the consumer stops early.
    running.catch(() => undefined);
    for (;;) {
      const next = await Promise.race([running.then((result) => ({ result })), card.then((confirm) => ({ confirm }))]);
      if ("result" in next) {
        if (tool.write) memory.cache.clear();
        else memory.cache.set(key, next.result);
        if (next.result.urgent) throw new Urgent();
        return next.result;
      }
      card = nextCard();
      yield { type: "confirm", card: next.confirm };
    }
  }

  async function* step(call: AgentToolCall): AsyncGenerator<AgentEvent, ToolResult> {
    let result: ToolResult;
    try {
      result = yield* run(call);
    } catch (e) {
      if (e instanceof Urgent || e instanceof StaleSessionError || e instanceof DeviceOnlyError || s.signal.aborted) throw e;
      result = { forModel: { error: "failed" }, say: t("agent.failed") };
    }
    if (!deps.session.isCurrent(s)) throw new StaleSessionError("unknown");
    turn.push({ role: "assistant", content: "", toolCalls: [call] }, { role: "tool", toolCallId: call.id, content: toolContent(result) });
    if (result.card) yield { type: "card", card: result.card };
    if (result.unavailable) throw new DeviceOnlyError(call.name);
    return result;
  }

  try {
    if (direct) {
      yield { type: "thinking" };
      const result = yield* step(direct);
      yield done(result.say ?? t("agent.done"));
      return;
    }
    // A request to change a dose is refused here, offline too, and never sent out.
    const rules = classify(text);
    if (rules.intent === "UNSUPPORTED" && rules.slots.reason === "dose_change" && !/language|english|hindi|malayalam/i.test(text)) {
      yield done(t("ayu.answer.doseChange"));
      return;
    }
    // Device-only comes before consent: Allow could not send anything in that mode.
    await pendingProcessingMode();
    if (currentMode() === "device_only") {
      yield { type: "unavailable", reason: "device_only" };
      return;
    }
    if (!hasAgentConsent(profileId)) {
      yield { type: "unavailable", reason: "consent" };
      return;
    }
    yield { type: "thinking" };
    const send = deps.fetch ?? fetch;
    for (let hop = 0; ; hop++) {
      const request: AgentTurnRequest = { locale, messages: trim([...memory.messages, ...turn]), tools: registeredTools() };
      const timeout = AbortSignal.timeout(TIMEOUT_MS);
      let reply: AgentTurnResponse;
      try {
        const res = await deps.session.guard(s, send(apiUrl("/api/agent/turn"), {
          method: "POST",
          // Only reached after hasAgentConsent above.
          headers: { "content-type": "application/json", "x-sva-external-consent": "true" },
          body: JSON.stringify(request),
          signal: AbortSignal.any([s.signal, timeout]),
        }));
        const body: unknown = await deps.session.guard(s, res.json());
        reply = res.ok ? AgentTurnResponse.parse(body) : { kind: "unavailable", reason: "provider" };
      } catch (e) {
        if (e instanceof DeviceOnlyError) throw e;
        if (e instanceof StaleSessionError || s.signal.aborted) return;
        reply = { kind: "unavailable", reason: timeout.aborted ? "timeout" : "provider" };
      }
      if (reply.kind === "urgent") {
        yield { type: "urgent" };
        return;
      }
      if (reply.kind === "unavailable") {
        yield { type: "unavailable", reason: reply.reason };
        return;
      }
      if (reply.kind === "reply") {
        yield done(reply.text);
        return;
      }
      if (hop >= MAX_HOPS) {
        yield done(t("agent.failed"));
        return;
      }
      yield* step(reply.calls[0]);
    }
  } catch (e) {
    // A profile switch ends the turn silently: nothing of the old profile is shown.
    if (e instanceof StaleSessionError || s.signal.aborted) return;
    if (e instanceof DeviceOnlyError) {
      yield { type: "unavailable", reason: "device_only" };
      return;
    }
    yield e instanceof Urgent ? { type: "urgent" } : { type: "say", text: t("agent.failed") };
  }
}
