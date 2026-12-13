// Tool and fast-path registry. Tools run in the browser against local data only.
// A write tool must await ctx.confirm and then write through ctx.commit; the model never confirms.
import type { useProfiles } from "@/components/ProfileProvider";
import type { LocaleCode } from "@/lib/i18n/types";
import type { AgentToolCall, AgentToolName } from "./contract";

export type { AgentToolCall, AgentToolName };

export type AgentLocale = "en" | "hi" | "ml";
export type ConfirmCard = { kind: "confirm"; title: string; readback: string; fields: { label: string; value: string }[] };
// Open union: the UI renders known kinds and shows unknown ones as a plain text card.
export type AgentCard = { kind: string } & Record<string, unknown>;

type ProfileState = ReturnType<typeof useProfiles>;
// useProfiles() itself can be passed: these are its repository fields.
export type AgentRepos = Pick<
  ProfileState,
  | "consultations" | "plans" | "doses" | "notes" | "observations" | "exporter" | "symptoms"
  | "documents" | "bills" | "inbox" | "sharing" | "refills" | "civicCards"
>;

export type ToolContext = {
  profileId: string;
  locale: AgentLocale;
  signal: AbortSignal;
  guard: <T>(p: Promise<T>) => Promise<T>;
  confirm: (card: ConfirmCard) => Promise<boolean>;
  repos: AgentRepos;
  timeZone: string;
  // Exactly as heard or typed. Write tools check the model's text and values against it.
  originalUtterance: string;
  // Bound to the session captured at turn start: rejects if the profile switched.
  commit: <T>(write: (profileId: string) => Promise<T>) => Promise<T>;
  setLocale: (locale: LocaleCode) => Promise<void>;
};
// `say` is an optional ready-made sentence, spoken when no model is involved (fast path).
// `urgent: true` makes the loop show the fixed 112 message and end the turn, before anything else.
export type ToolResult = { forModel: Record<string, unknown>; card?: AgentCard; say?: string; urgent?: true; unavailable?: "device_only" };
export type ToolHandler = (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;
export type FastPathRule = (normalized: string, locale: AgentLocale, original: string) => AgentToolCall | null;

const tools = new Map<AgentToolName, { handler: ToolHandler; write: boolean }>();
const rules: FastPathRule[] = [];

export function registerTool(name: AgentToolName, handler: ToolHandler, opts?: { write?: boolean }): void {
  tools.set(name, { handler, write: opts?.write ?? false });
}

export function registerFastPath(rule: FastPathRule): void {
  rules.push(rule);
}

export const toolFor = (name: AgentToolName) => tools.get(name);
export const registeredTools = (): AgentToolName[] => [...tools.keys()];
export const registeredRules = (): readonly FastPathRule[] => rules;
