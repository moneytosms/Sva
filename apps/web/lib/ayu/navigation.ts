import { placeIntent, placesHref } from "./placeIntent";
import { normalizeCommand } from "./visitWalkthrough";
import { reportLinkRequest } from "./reportLink";

const destinations = [
  ["/", ["today", "home", "dashboard"]],
  ["/medicines", ["medicines", "my medicines", "medications"]],
  ["/appointments", ["visits", "appointments", "my appointments"]],
  ["/history", ["records", "my records", "history"]],
  ["/consultation", ["consultation", "consultations", "record a consultation"]],
  ["/readings", ["readings", "my readings", "measurements"]],
  ["/documents", ["documents", "my documents", "document wallet"]],
  ["/summary", ["visit summary", "pre visit summary"]],
  ["/inbox", ["inbox", "voice inbox"]],
  ["/checklists", ["checklists", "hospital checklists"]],
  ["/circle", ["care circle", "family circle"]],
  ["/circle/sharing", ["sharing settings", "care circle sharing"]],
  ["/emergency", ["emergency card", "my emergency card"]],
  ["/blood", ["blood donor centre", "blood donor center", "blood donation"]],
  ["/blood/ask", ["blood request form", "ask for blood"]],
  ["/help", ["help", "community help"]],
  ["/help/places", ["nearby hospitals", "health facilities", "places to get care"]],
  ["/help/scam", ["scam check"]],
  ["/help/schemes", ["health schemes", "government health schemes"]],
  ["/settings", ["settings"]],
  ["/settings/language", ["language settings"]],
  ["/settings/voice", ["voice settings"]],
  ["/settings/reminders", ["reminder settings"]],
  ["/settings/profile", ["profile settings"]],
  ["/settings/account", ["account settings"]],
  ["/account", ["account"]],
  ["/install", ["install sva"]],
  ["/about", ["about sva"]],
] as const;

type Destination = (typeof destinations)[number][0];

export type AyuNavigation = { kind: "page"; href: Destination | ReturnType<typeof placesHref> } | { kind: "visitTasks" } |
  { kind: "reportLink"; request: NonNullable<ReturnType<typeof reportLinkRequest>> };

const taskQuestions = [
  "what should i do before my next visit",
  "what do i need to do before my next visit",
  "what do i have to do before my next visit",
  "what s left before my next visit",
  "review my visit tasks",
  "review visit tasks",
];

export function ayuNavigation(utterance: string): AyuNavigation | null {
  const report = reportLinkRequest(utterance);
  if (report) return { kind: "reportLink", request: report };
  const command = normalizeCommand(utterance).replace(/^please /u, "").replace(/ please$/u, "");
  if (taskQuestions.includes(command)) return { kind: "visitTasks" };
  const place = placeIntent(utterance);
  if (place) return { kind: "page", href: placesHref(place) };
  if (command === "hospital checklist" || command === "open hospital checklist") return { kind: "page", href: "/checklists" };
  const name = /^(?:open|show(?: me)?|go to|take me to) (?:the )?(.+?)(?: page| screen)?$/u.exec(command)?.[1];
  if (!name) return null;
  if (["visit tasks", "my visit tasks", "tasks before my next visit"].includes(name)) return { kind: "visitTasks" };
  for (const [href, names] of destinations) {
    if (names.some((alias) => alias === name)) return { kind: "page", href };
  }
  return null;
}

export function visitReviewCommand(utterance: string): "quote" | "add" | "skip" | "repeat" | "close" | null {
  const command = normalizeCommand(utterance).replace(/^please /u, "").replace(/ please$/u, "");
  if (["hear the quote", "read the quote", "read the source", "hear source"].includes(command)) return "quote";
  if (["add this task", "add the task", "save this task"].includes(command)) return "add";
  if (["skip", "skip this task", "next", "next task"].includes(command)) return "skip";
  if (["repeat", "repeat the task", "read again"].includes(command)) return "repeat";
  if (["stop review", "close review", "cancel"].includes(command)) return "close";
  return null;
}
