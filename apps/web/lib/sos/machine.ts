// SOS state machine (#158): a pure reducer. Time comes in as `now`, effects go out as data, so the
// component stays thin and every transition is testable with a frozen clock.

export const HOLD_MS = 2000;
export const WINDOW_MS = 5000;
// A queued alert older than this is dropped, never sent late.
export const QUEUE_TTL_MS = 15 * 60_000;

export type SosLocation = { lat: number; lng: number; accuracyM: number };

export type SosResult =
  | { status: "sent"; sosId: string; recipients: number }
  | { status: "no_recipients" }
  | { status: "not_signed_in" }
  | { status: "device_only" }
  | { status: "failed"; retryable: boolean }
  | { status: "queued" };

export type SosAlert =
  | { kind: "window"; deadline: number; location: SosLocation | null }
  | { kind: "sending"; location: SosLocation | null }
  | { kind: "queued"; queuedAt: number; location: SosLocation | null }
  | { kind: "sent"; recipients: number }
  | { kind: "cancelled" }
  | { kind: "none" }
  | { kind: "device_only" }
  | { kind: "failed"; reason: "error" | "expired" };

export type SosState =
  | { phase: "idle" }
  | { phase: "holding"; startedAt: number }
  | { phase: "confirming" }
  | { phase: "active"; eventId: string; triggeredAt: number; alert: SosAlert };

export type SosEvent =
  | { type: "holdStart" }
  | { type: "holdEnd" }
  | { type: "openConfirm" }
  | { type: "confirm" }
  | { type: "tick" }
  | { type: "cancelAlert" }
  | { type: "includeLocation"; location: SosLocation }
  | { type: "sendResult"; eventId: string; result: SosResult }
  | { type: "online" }
  | { type: "close" };

export type SosEffect =
  | { type: "startScript" }
  | { type: "callSend"; clientEventId: string; triggeredAt: number; location: SosLocation | null }
  | { type: "dropQueued"; clientEventId: string };

export type SosStep = { state: SosState; effects: SosEffect[] };

const IDLE: SosState = { phase: "idle" };
const stay = (state: SosState): SosStep => ({ state, effects: [] });

const begin = (now: number, newId: () => string): SosStep => ({
  state: { phase: "active", eventId: newId(), triggeredAt: now, alert: { kind: "window", deadline: now + WINDOW_MS, location: null } },
  effects: [{ type: "startScript" }],
});

const send = (s: Extract<SosState, { phase: "active" }>, location: SosLocation | null): SosStep => ({
  state: { ...s, alert: { kind: "sending", location } },
  effects: [{ type: "callSend", clientEventId: s.eventId, triggeredAt: s.triggeredAt, location }],
});

export function sosReducer(state: SosState, event: SosEvent, now: number, newId: () => string = () => crypto.randomUUID()): SosStep {
  switch (event.type) {
    case "holdStart":
      return state.phase === "idle" ? stay({ phase: "holding", startedAt: now }) : stay(state);
    case "holdEnd":
      if (state.phase !== "holding") return stay(state);
      return now - state.startedAt >= HOLD_MS ? begin(now, newId) : stay(IDLE);
    case "openConfirm":
      return state.phase === "idle" ? stay({ phase: "confirming" }) : stay(state);
    case "confirm":
      return state.phase === "confirming" ? begin(now, newId) : stay(state);
    case "tick": {
      if (state.phase === "holding") return now - state.startedAt >= HOLD_MS ? begin(now, newId) : stay(state);
      if (state.phase !== "active") return stay(state);
      const a = state.alert;
      if (a.kind === "window") return now >= a.deadline ? send(state, a.location) : stay(state);
      if (a.kind === "queued" && now - a.queuedAt > QUEUE_TTL_MS) {
        return { state: { ...state, alert: { kind: "failed", reason: "expired" } }, effects: [{ type: "dropQueued", clientEventId: state.eventId }] };
      }
      return stay(state);
    }
    case "cancelAlert": {
      if (state.phase !== "active") return stay(state);
      const a = state.alert;
      if (a.kind === "window") return stay({ ...state, alert: { kind: "cancelled" } });
      if (a.kind === "queued") return { state: { ...state, alert: { kind: "cancelled" } }, effects: [{ type: "dropQueued", clientEventId: state.eventId }] };
      return stay(state);
    }
    case "includeLocation":
      return state.phase === "active" && state.alert.kind === "window" ? stay({ ...state, alert: { ...state.alert, location: event.location } }) : stay(state);
    case "sendResult": {
      // Late or foreign results (after close, or for an older trigger) change nothing.
      if (state.phase !== "active" || state.eventId !== event.eventId || state.alert.kind !== "sending") return stay(state);
      const { result } = event;
      const location = state.alert.location;
      const alert: SosAlert =
        result.status === "sent"
          ? { kind: "sent", recipients: result.recipients }
          : result.status === "queued"
            ? { kind: "queued", queuedAt: now, location }
            : result.status === "device_only"
              ? { kind: "device_only" }
              : result.status === "failed"
                ? { kind: "failed", reason: "error" }
                : { kind: "none" };
      return stay({ ...state, alert });
    }
    case "online": {
      if (state.phase !== "active" || state.alert.kind !== "queued") return stay(state);
      if (now - state.alert.queuedAt > QUEUE_TTL_MS) {
        return { state: { ...state, alert: { kind: "failed", reason: "expired" } }, effects: [{ type: "dropQueued", clientEventId: state.eventId }] };
      }
      return send(state, state.alert.location);
    }
    case "close":
      return { state: IDLE, effects: state.phase === "active" && state.alert.kind === "queued" ? [{ type: "dropQueued", clientEventId: state.eventId }] : [] };
  }
}
