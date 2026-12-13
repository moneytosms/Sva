import { describe, expect, it } from "vitest";
import { AGENT_TOOL_SPECS, AGENT_TOOLS, AgentToolCall, AgentTurnRequest, AgentTurnResponse } from "../src/index";

const ARGS: Record<(typeof AGENT_TOOLS)[number], Record<string, unknown>> = {
  read_today: {},
  read_medicines: {},
  log_dose: { medicationId: "med-1", status: "taken" },
  start_consultation: {},
  stop_consultation: {},
  review_consultation: {},
  confirm_field: { proposalId: "p-1", field: "dose", answer: "no", correction: "1 tablet" },
  find_places: { category: "blood_centre", district: "kottayam", accessible: true },
  navigate: { path: "/medicines" },
  read_visit_summary: {},
  schedule_test_reminder: { inSeconds: 30 },
  record_reading: { kind: "bp", value: "120/80", unit: "mmHg" },
  log_symptom: { text: "headache since morning" },
  add_note: { text: "bring the old prescription" },
  list_documents: {},
  read_document: { documentId: "doc-1" },
  list_appointments: {},
  add_appointment: { title: "Eye check", when: "2026-12-20T10:30:00+05:30", place: "Synthetic Clinic" },
  refill_status: {},
  show_emergency_card: {},
  open_checklist: { kind: "admission" },
  share_with_circle: { what: "today" },
  ask_for_blood: {},
  set_language: { locale: "ml" },
  prepare_visit: {},
};

const user = { role: "user", content: "what do I take today" } as const;

describe("agent contract", () => {
  it("has a spec and a valid example for every tool", () => {
    expect(AGENT_TOOL_SPECS.map((s) => s.name)).toEqual([...AGENT_TOOLS]);
    for (const s of AGENT_TOOL_SPECS) expect(s.parameters).toMatchObject({ type: "object", additionalProperties: false });
  });

  it.each(AGENT_TOOLS)("round-trips a %s call", (name) => {
    const call = { id: "c1", name, args: ARGS[name] };
    expect(AgentToolCall.parse(call)).toEqual(call);
    const res = { kind: "tool_calls", calls: [call] };
    expect(AgentTurnResponse.parse(JSON.parse(JSON.stringify(res)))).toEqual(res);
  });

  it.each([
    { kind: "reply", text: "You have two doses today." },
    { kind: "tool_calls", calls: [{ id: "c1", name: "read_today", args: {} }] },
    { kind: "urgent" },
    { kind: "unavailable", reason: "consent" },
    { kind: "unavailable", reason: "provider" },
    { kind: "unavailable", reason: "timeout" },
  ])("round-trips response kind $kind", (res) => {
    expect(AgentTurnResponse.parse(res)).toEqual(res);
  });

  it("round-trips a full request", () => {
    const req = {
      locale: "en",
      messages: [
        user,
        { role: "assistant", content: "", toolCalls: [{ id: "c1", name: "read_today", args: {} }] },
        { role: "tool", toolCallId: "c1", content: "{\"doses\":2}" },
        { role: "assistant", content: "You have two doses." },
      ],
      tools: [...AGENT_TOOLS],
    };
    expect(AgentTurnRequest.parse(req)).toEqual(req);
  });

  it("rejects an unknown tool name", () => {
    expect(AgentToolCall.safeParse({ id: "c1", name: "delete_everything", args: {} }).success).toBe(false);
    expect(AgentTurnRequest.safeParse({ locale: "en", messages: [user], tools: ["delete_everything"] }).success).toBe(false);
  });

  it("rejects oversize args", () => {
    expect(AgentToolCall.safeParse({ id: "c1", name: "log_symptom", args: { text: "a".repeat(2100) } }).success).toBe(false);
    expect(AgentToolCall.safeParse({ id: "c1", name: "read_today", args: { pad: "a".repeat(2100) } }).success).toBe(false);
  });

  it("rejects 25 messages and accepts 24", () => {
    const msgs = (n: number) => Array.from({ length: n }, () => user);
    expect(AgentTurnRequest.safeParse({ locale: "en", messages: msgs(24), tools: [] }).success).toBe(true);
    expect(AgentTurnRequest.safeParse({ locale: "en", messages: msgs(25), tools: [] }).success).toBe(false);
  });

  it("rejects content over 2000 characters", () => {
    expect(AgentTurnRequest.safeParse({ locale: "en", messages: [{ role: "user", content: "a".repeat(2001) }], tools: [] }).success).toBe(false);
  });

  it("rejects bad args for a known tool", () => {
    const bad = [
      { name: "log_dose", args: { medicationId: "m", status: "doubled" } },
      { name: "navigate", args: { path: "https://example.org" } },
      { name: "schedule_test_reminder", args: { inSeconds: 5 } },
      { name: "read_today", args: { extra: 1 } },
      { name: "record_reading", args: { kind: "bp", value: "120/80", unit: null } },
      { name: "add_appointment", args: { title: "x", when: "tomorrow" } },
    ];
    for (const b of bad) expect(AgentToolCall.safeParse({ id: "c1", ...b }).success, b.name).toBe(false);
  });
});
