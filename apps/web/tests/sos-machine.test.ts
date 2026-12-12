// SOS state machine (#158). Pure reducer with a frozen clock: effects are data.
import { describe, expect, it } from "vitest";
import { HOLD_MS, QUEUE_TTL_MS, WINDOW_MS, sosReducer, type SosEffect, type SosEvent, type SosState } from "@/lib/sos/machine";

const IDLE: SosState = { phase: "idle" };
const T0 = 1_000_000;

function run(steps: [number, SosEvent][], from: SosState = IDLE) {
  let state = from;
  const effects: SosEffect[] = [];
  for (const [at, event] of steps) {
    const r = sosReducer(state, event, T0 + at);
    state = r.state;
    effects.push(...r.effects);
  }
  return { state, effects };
}
const sends = (e: SosEffect[]) => e.filter((x) => x.type === "callSend");
const alertOf = (s: SosState) => (s.phase === "active" ? s.alert : null);
const idOf = (s: SosState) => (s.phase === "active" ? s.eventId : "");
const trigger = (): [number, SosEvent][] => [
  [0, { type: "holdStart" }],
  [HOLD_MS, { type: "holdEnd" }],
];

describe("hold", () => {
  it("a hold shorter than 2000 ms ends idle with no effect", () => {
    const r = run([[0, { type: "holdStart" }], [HOLD_MS - 1, { type: "holdEnd" }]]);
    expect(r.state).toEqual(IDLE);
    expect(r.effects).toEqual([]);
  });
  it("a tick before 2000 ms keeps holding", () => {
    expect(run([[0, { type: "holdStart" }], [1999, { type: "tick" }]]).state.phase).toBe("holding");
  });
  it("exactly 2000 ms reaches active/window and starts the script", () => {
    const r = run(trigger());
    expect(alertOf(r.state)?.kind).toBe("window");
    expect(r.effects).toEqual([{ type: "startScript" }]);
  });
  it("2000 ms by tick while still held also triggers", () => {
    expect(alertOf(run([[0, { type: "holdStart" }], [HOLD_MS, { type: "tick" }]]).state)?.kind).toBe("window");
  });
  it("holdEnd with no hold in progress does nothing", () => {
    expect(run([[0, { type: "holdEnd" }]]).state).toEqual(IDLE);
  });
});

describe("keyboard path", () => {
  it("confirm without the confirm step does nothing", () => {
    expect(run([[0, { type: "confirm" }]]).state).toEqual(IDLE);
  });
  it("openConfirm then confirm reaches the window", () => {
    expect(alertOf(run([[0, { type: "openConfirm" }], [10, { type: "confirm" }]]).state)?.kind).toBe("window");
  });
  it("Not now (close) from the confirm step returns to idle without effects", () => {
    const r = run([[0, { type: "openConfirm" }], [10, { type: "close" }]]);
    expect(r.state).toEqual(IDLE);
    expect(r.effects).toEqual([]);
  });
  it("opening the confirm step never starts an alert", () => {
    const r = run([[0, { type: "openConfirm" }], [60_000, { type: "tick" }]]);
    expect(r.state.phase).toBe("confirming");
    expect(sends(r.effects)).toEqual([]);
  });
});

describe("cancel window", () => {
  it("cancel inside 5000 ms ends cancelled and send is never called", () => {
    const r = run([...trigger(), [HOLD_MS + WINDOW_MS - 1, { type: "cancelAlert" }], [HOLD_MS + WINDOW_MS + 1000, { type: "tick" }]]);
    expect(alertOf(r.state)?.kind).toBe("cancelled");
    expect(sends(r.effects)).toEqual([]);
  });
  it("tick at 5000 ms calls send exactly once even if tick repeats", () => {
    const at = HOLD_MS + WINDOW_MS;
    const r = run([...trigger(), [at, { type: "tick" }], [at, { type: "tick" }], [at + 500, { type: "tick" }]]);
    expect(sends(r.effects)).toHaveLength(1);
    expect(alertOf(r.state)?.kind).toBe("sending");
  });
  it("tick at 4999 ms does not send", () => {
    expect(sends(run([...trigger(), [HOLD_MS + WINDOW_MS - 1, { type: "tick" }]]).effects)).toEqual([]);
  });
  it("cancel after the window closed is ignored", () => {
    const r = run([...trigger(), [HOLD_MS + WINDOW_MS, { type: "tick" }], [HOLD_MS + WINDOW_MS + 1, { type: "cancelAlert" }]]);
    expect(alertOf(r.state)?.kind).toBe("sending");
  });
  it("the sent request carries one client event id and the chosen location", () => {
    const location = { lat: 10, lng: 76, accuracyM: 30 };
    const r = run([...trigger(), [HOLD_MS + 100, { type: "includeLocation", location }], [HOLD_MS + WINDOW_MS, { type: "tick" }]]);
    const [send] = sends(r.effects);
    expect(send).toMatchObject({ type: "callSend", location, triggeredAt: T0 + HOLD_MS });
    expect(send.type === "callSend" && send.clientEventId).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("without a location the request carries null", () => {
    expect(sends(run([...trigger(), [HOLD_MS + WINDOW_MS, { type: "tick" }]]).effects)[0]).toMatchObject({ location: null });
  });
  it("location arriving after the window is ignored", () => {
    const r = run([...trigger(), [HOLD_MS + WINDOW_MS, { type: "tick" }], [HOLD_MS + WINDOW_MS + 5, { type: "includeLocation", location: { lat: 1, lng: 1, accuracyM: 1 } }]]);
    expect(JSON.stringify(r.state)).not.toContain('"lat"');
  });
});

describe("results", () => {
  const sending = () => run([...trigger(), [HOLD_MS + WINDOW_MS, { type: "tick" }]]).state;
  const result = (r: Extract<SosEvent, { type: "sendResult" }>["result"], from = sending(), id = idOf(from)) =>
    alertOf(sosReducer(from, { type: "sendResult", eventId: id, result: r }, T0 + 20_000).state);

  it("maps each transport result to its state", () => {
    expect(result({ status: "sent", sosId: "x", recipients: 3 })).toEqual({ kind: "sent", recipients: 3 });
    expect(result({ status: "no_recipients" })?.kind).toBe("none");
    expect(result({ status: "not_signed_in" })?.kind).toBe("none");
    expect(result({ status: "device_only" })).toEqual({ kind: "device_only" });
    expect(result({ status: "failed", retryable: true })).toMatchObject({ kind: "failed", reason: "error" });
    expect(result({ status: "queued" })).toMatchObject({ kind: "queued" });
  });
  it("a result after close is ignored", () => {
    const s = sending();
    const closed = sosReducer(s, { type: "close" }, T0 + 9000).state;
    expect(closed).toEqual(IDLE);
    expect(sosReducer(closed, { type: "sendResult", eventId: idOf(s), result: { status: "sent", sosId: "x", recipients: 1 } }, T0 + 9100).state).toEqual(IDLE);
  });
  it("a result for an older trigger is ignored", () => {
    const first = sending();
    const shifted = trigger().map(([a, e]) => [a + 50_000, e] as [number, SosEvent]);
    const second = run([...shifted, [50_000 + HOLD_MS + WINDOW_MS, { type: "tick" }]]).state;
    expect(result({ status: "sent", sosId: "x", recipients: 1 }, second, idOf(first))?.kind).toBe("sending");
  });
});

describe("offline queue", () => {
  const queued = () => {
    const s = run([...trigger(), [HOLD_MS + WINDOW_MS, { type: "tick" }]]).state;
    return sosReducer(s, { type: "sendResult", eventId: idOf(s), result: { status: "queued" } }, T0 + 7000).state;
  };
  it("queued then online retries once", () => {
    const r = run([[10_000, { type: "online" }], [10_001, { type: "online" }]], queued());
    expect(sends(r.effects)).toHaveLength(1);
    expect(alertOf(r.state)?.kind).toBe("sending");
  });
  it("online after more than 15 minutes drops the alert as failed", () => {
    const r = run([[7000 + QUEUE_TTL_MS + 1, { type: "online" }]], queued());
    expect(sends(r.effects)).toEqual([]);
    expect(alertOf(r.state)).toMatchObject({ kind: "failed", reason: "expired" });
    expect(r.effects).toEqual([{ type: "dropQueued", clientEventId: expect.stringMatching(/^[0-9a-f-]{36}$/) }]);
  });
  it("online exactly at 15 minutes still retries", () => {
    expect(sends(run([[7000 + QUEUE_TTL_MS, { type: "online" }]], queued()).effects)).toHaveLength(1);
  });
  it("tick also drops an expired queued alert", () => {
    expect(alertOf(run([[7000 + QUEUE_TTL_MS + 1, { type: "tick" }]], queued()).state)).toMatchObject({ kind: "failed", reason: "expired" });
  });
  it("online outside queued does nothing", () => {
    expect(run([[0, { type: "online" }]]).effects).toEqual([]);
  });
  it("cancel while queued drops the queue and ends cancelled", () => {
    const r = run([[8000, { type: "cancelAlert" }]], queued());
    expect(alertOf(r.state)?.kind).toBe("cancelled");
    expect(r.effects).toEqual([{ type: "dropQueued", clientEventId: expect.stringMatching(/^[0-9a-f-]{36}$/) }]);
  });
  it("close while queued drops the queue", () => {
    const r = run([[8000, { type: "close" }]], queued());
    expect(r.state).toEqual(IDLE);
    expect(r.effects).toEqual([{ type: "dropQueued", clientEventId: expect.stringMatching(/^[0-9a-f-]{36}$/) }]);
  });
});
