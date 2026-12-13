// Voice-mode agent turn contract (POST /v1/agent/turn). Mirrors
// contracts/python/sva_contracts/agent.py. The model only proposes tool
// calls; the browser runs them against local data, so every call is checked
// here against its tool's argument schema before anything acts on it.
// Does not import ./index (it is re-exported there).
import { z } from "zod";

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const cps = (s: string): number => Array.from(s).length;
const text = (min: number, max: number) =>
  z.string().min(min).refine((s) => !LONE_SURROGATE.test(s) && cps(s) >= min && cps(s) <= max, `length must be ${min}..${max} code points`);

export const AGENT_MAX_MESSAGES = 24;
export const AGENT_MAX_CONTENT = 2000;
export const AGENT_MAX_ARGS_BYTES = 2048;
export const AGENT_MAX_CALLS = 8;

// Copied from apps/web/lib/civic/placeSchema.ts: contracts never import web code.
const PlaceCategory = z.enum(["district_hospital", "blood_centre", "jan_aushadhi", "pharmacy_24x7", "diagnostic_lab", "public_toilet"]);
const District = z.enum([
  "thiruvananthapuram", "kollam", "pathanamthitta", "alappuzha", "kottayam", "idukki", "ernakulam",
  "thrissur", "palakkad", "malappuram", "kozhikode", "wayanad", "kannur", "kasaragod",
]);

// Copied from the destinations in apps/web/lib/ayu/navigation.ts.
export const AGENT_DESTINATIONS = [
  "/", "/medicines", "/appointments", "/history", "/consultation", "/readings", "/documents", "/summary",
  "/inbox", "/checklists", "/circle", "/circle/sharing", "/emergency", "/blood", "/blood/ask", "/help",
  "/help/places", "/help/scam", "/help/schemes", "/settings", "/settings/language", "/settings/voice",
  "/settings/reminders", "/settings/profile", "/settings/account", "/account", "/install", "/about",
] as const;

const Id = text(1, 64);
const ISO_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]{1,3})?)?(Z|[+-][0-9]{2}:[0-9]{2})?)?$/;
const none = z.strictObject({});

const tool = <S extends z.ZodType>(description: string, args: S) => ({ description, args });

const TOOLS = {
  read_today: tool("Read today's medicines and doses for the active profile.", none),
  read_medicines: tool("List the active profile's verified medicines.", none),
  log_dose: tool("Log one dose as taken or skipped. Read it back first.", z.strictObject({
    medicationId: Id,
    status: z.enum(["taken", "skipped"]),
  })),
  start_consultation: tool("Start recording a consultation after consent.", none),
  stop_consultation: tool("Stop the consultation recording.", none),
  review_consultation: tool("Open the review of the last consultation's proposals.", none),
  confirm_field: tool("Record the person's yes or no for one proposal field.", z.strictObject({
    proposalId: Id,
    field: z.enum(["name", "strength", "dose", "frequency", "timing", "duration"]),
    answer: z.enum(["yes", "no"]),
    correction: text(1, 200).optional(),
  })),
  find_places: tool("Find nearby health places by category.", z.strictObject({
    category: PlaceCategory,
    district: District.optional(),
    accessible: z.boolean().optional(),
  })),
  navigate: tool("Open one screen of the app.", z.strictObject({ path: z.enum(AGENT_DESTINATIONS) })),
  read_visit_summary: tool("Read the pre-visit summary.", none),
  schedule_test_reminder: tool("Schedule a test reminder a few seconds from now.", z.strictObject({
    inSeconds: z.number().int().min(10).max(600),
  })),
  record_reading: tool("Propose a reading exactly as said; the person confirms it. Never interpret it.", z.strictObject({
    kind: z.enum(["bp", "sugar", "weight", "temperature", "pulse", "spo2"]),
    value: text(1, 32),
    unit: text(1, 16).optional(),
  })),
  log_symptom: tool("Log a symptom in the person's words.", z.strictObject({ text: text(1, 500) })),
  add_note: tool("Add a note in the person's words.", z.strictObject({ text: text(1, 500) })),
  list_documents: tool("List saved documents.", none),
  read_document: tool("Read a document's saved fields verbatim.", z.strictObject({ documentId: Id })),
  list_appointments: tool("List upcoming appointments.", none),
  add_appointment: tool("Propose an appointment; the person confirms it.", z.strictObject({
    title: text(1, 200),
    when: z.string().regex(ISO_RE),
    place: text(1, 200).optional(),
  })),
  refill_status: tool("Read which medicines are running low.", none),
  show_emergency_card: tool("Show the emergency card.", none),
  open_checklist: tool("Open a hospital checklist.", z.strictObject({ kind: text(1, 64).optional() })),
  share_with_circle: tool("Prepare a share with the care circle; the person taps to send.", z.strictObject({
    what: z.enum(["today", "medicines", "summary"]),
  })),
  ask_for_blood: tool("Open the blood request flow.", none),
  set_language: tool("Change the app language.", z.strictObject({ locale: z.enum(["en", "hi", "ml"]) })),
  prepare_visit: tool("Prepare a pre-visit summary and questions.", none),
} as const;

export const AGENT_TOOLS = [
  "read_today", "read_medicines", "log_dose", "start_consultation", "stop_consultation", "review_consultation",
  "confirm_field", "find_places", "navigate", "read_visit_summary", "schedule_test_reminder",
  "record_reading", "log_symptom", "add_note", "list_documents", "read_document", "list_appointments",
  "add_appointment", "refill_status", "show_emergency_card", "open_checklist", "share_with_circle",
  "ask_for_blood", "set_language", "prepare_visit",
] as const satisfies readonly (keyof typeof TOOLS)[];
export type AgentToolName = (typeof AGENT_TOOLS)[number];
export const AgentToolName = z.enum(AGENT_TOOLS);

export const AGENT_TOOL_ARGS: { [K in AgentToolName]: (typeof TOOLS)[K]["args"] } = Object.fromEntries(
  AGENT_TOOLS.map((n) => [n, TOOLS[n].args]),
) as { [K in AgentToolName]: (typeof TOOLS)[K]["args"] };

export type AgentToolSpec = { name: AgentToolName; description: string; parameters: Record<string, unknown> };

// JSON-schema specs sent to the model as `tools` and checked by the backend.
export const AGENT_TOOL_SPECS: readonly AgentToolSpec[] = AGENT_TOOLS.map((name) => {
  const { $schema: _, ...parameters } = z.toJSONSchema(TOOLS[name].args, { io: "input" });
  return { name, description: TOOLS[name].description, parameters };
});

const utf8Bytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

export const AgentToolCall = z
  .strictObject({ id: Id, name: AgentToolName, args: z.record(z.string(), z.unknown()) })
  .superRefine((c, ctx) => {
    if (utf8Bytes(c.args) > AGENT_MAX_ARGS_BYTES) return ctx.addIssue({ code: "custom", message: "tool args exceed 2 KB" });
    if (!AGENT_TOOL_ARGS[c.name].safeParse(c.args).success) ctx.addIssue({ code: "custom", message: `invalid args for ${c.name}` });
  });
export type AgentToolCall = { id: string; name: AgentToolName; args: Record<string, unknown> };

const ToolCalls = z.array(AgentToolCall).min(1).max(AGENT_MAX_CALLS);

export const AgentMessage = z.discriminatedUnion("role", [
  z.strictObject({ role: z.literal("user"), content: text(1, AGENT_MAX_CONTENT) }),
  z.strictObject({ role: z.literal("assistant"), content: text(0, AGENT_MAX_CONTENT), toolCalls: ToolCalls.optional() }),
  z.strictObject({ role: z.literal("tool"), toolCallId: Id, content: text(1, AGENT_MAX_CONTENT) }),
]);
export type AgentMessage = z.infer<typeof AgentMessage>;

export const AgentLocale = z.enum(["en", "hi", "ml"]);

export const AgentTurnRequest = z.strictObject({
  locale: AgentLocale,
  messages: z.array(AgentMessage).min(1).max(AGENT_MAX_MESSAGES),
  tools: z.array(AgentToolName).max(AGENT_TOOLS.length).refine((t) => new Set(t).size === t.length, "duplicate tool"),
});
export type AgentTurnRequest = z.infer<typeof AgentTurnRequest>;

export const AgentTurnResponse = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("reply"), text: text(1, AGENT_MAX_CONTENT) }),
  z.strictObject({ kind: z.literal("tool_calls"), calls: ToolCalls }),
  z.strictObject({ kind: z.literal("urgent") }),
  z.strictObject({ kind: z.literal("unavailable"), reason: z.enum(["consent", "provider", "timeout", "credits"]) }),
]);
export type AgentTurnResponse = z.infer<typeof AgentTurnResponse>;
