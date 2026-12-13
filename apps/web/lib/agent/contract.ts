// Local copy of the #451 wire contract. Delete and re-export from @sva/contracts once
// contracts/ts/src/agent.ts is on main.
import { z } from "zod";

export const AGENT_TOOLS = [
  "read_today", "read_medicines", "log_dose", "start_consultation", "stop_consultation", "review_consultation",
  "confirm_field", "find_places", "navigate", "read_visit_summary", "schedule_test_reminder",
  "record_reading", "log_symptom", "add_note", "list_documents", "read_document", "list_appointments",
  "add_appointment", "refill_status", "show_emergency_card", "open_checklist", "share_with_circle",
  "ask_for_blood", "set_language", "prepare_visit",
] as const;
export type AgentToolName = (typeof AGENT_TOOLS)[number];

export const AgentToolCall = z.strictObject({ id: z.string().min(1).max(64), name: z.enum(AGENT_TOOLS), args: z.record(z.string(), z.unknown()) });
export type AgentToolCall = z.infer<typeof AgentToolCall>;

export type AgentMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: AgentToolCall[] }
  | { role: "tool"; toolCallId: string; content: string };

export const AGENT_MAX_MESSAGES = 24;
export const AGENT_MAX_CONTENT = 2000;

export const AgentTurnResponse = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("reply"), text: z.string().min(1).max(4000) }),
  z.strictObject({ kind: z.literal("tool_calls"), calls: z.array(AgentToolCall).min(1).max(8) }),
  z.strictObject({ kind: z.literal("urgent") }),
  z.strictObject({ kind: z.literal("unavailable"), reason: z.enum(["consent", "provider", "timeout"]) }),
]);
export type AgentTurnRequest = { locale: "en" | "hi" | "ml"; messages: AgentMessage[]; tools: AgentToolName[] };
export type AgentTurnResponse = z.infer<typeof AgentTurnResponse>;
