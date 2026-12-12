import { QuestionMatchesRequest, QuestionMatchesResponse } from "@sva/contracts";
import type { StoredRevision } from "@/lib/consultation/model";
import type { LocaleCode } from "@/lib/i18n/types";
import { isUrgent } from "@/lib/plan/urgent";
import type { VisitTask } from "@/lib/plan/visitPreparation";
import { apiUrl } from "@/lib/platform/api";

const NAVIGATION = [
  ["next", ["next", "next task", "അടുത്തത്", "അടുത്ത കാര്യം", "आगे", "अगला", "अगला काम"]],
  ["previous", ["back", "previous", "previous task", "മുമ്പത്തേത്", "മുമ്പത്തെ കാര്യം", "पीछे", "पिछला", "पिछला काम"]],
  ["repeat", ["repeat", "read again", "വീണ്ടും വായിക്കുക", "വീണ്ടും പറയുക", "दोहराएँ", "फिर से पढ़ें"]],
  ["source", ["source", "hear source", "read the quote", "ഉറവിടം", "ഉറവിടം വായിക്കുക", "स्रोत", "स्रोत सुनाएँ"]],
  ["complete", ["done", "mark done", "mark as done", "പൂർത്തിയായി", "പൂർത്തിയായി അടയാളപ്പെടുത്തുക", "पूरा हुआ", "पूरा करें", "पूरा चिह्नित करें"]],
  ["confirm", ["confirm", "yes confirm", "സ്ഥിരീകരിക്കുക", "അതെ സ്ഥിരീകരിക്കുക", "पुष्टि करें", "हाँ पुष्टि करें"]],
  ["cancel", ["cancel", "റദ്ദാക്കുക", "രद्दാക്കുക", "रद्द करें"]],
] as const;

type Navigation = (typeof NAVIGATION)[number][0];
export type VisitCommand = { kind: Navigation | "unsupported" | "urgent" } | {
  kind: "find";
  query: string;
  complete: boolean;
};

// Keep the original words for E5. Only command comparison folds punctuation, case and spaces.
export function normalizeCommand(raw: string): string {
  return raw.normalize("NFC").toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, " ").trim();
}

const FIND = /^(?:find|search for|തിരയുക|കണ്ടെത്തുക|ढूँढें|ढूंढें|खोजें)\s+(.+)$/iu;
const COMPLETE = [
  /^mark\s+(.+?)\s+(?:as\s+)?(?:done|complete(?:d)?)$/iu,
  /^(.+?)\s+(?:പൂർത്തിയായി\s+അടയാളപ്പെടുത്തുക|പൂർത്തിയാക്കുക|ചെയ്തതായി\s+അടയാളപ്പെടുത്തുക)$/u,
  /^(.+?)\s+(?:को\s+)?(?:पूरा\s+(?:करें|चिह्नित\s+करें|कर\s+दो)|हो\s+गया)$/u,
];

export function visitCommand(raw: string): VisitCommand {
  const clean = raw.normalize("NFC").replace(/\s+/g, " ").trim().replace(/[.?!।…]+$/u, "");
  if (isUrgent(clean)) return { kind: "urgent" };
  const normalized = normalizeCommand(clean);
  for (const [kind, words] of NAVIGATION) {
    if (words.some((word) => normalizeCommand(word) === normalized)) return { kind };
  }
  for (const pattern of COMPLETE) {
    const query = pattern.exec(clean)?.[1];
    if (query && !/(?:\bnot|\bnever|नहीं|मत|വേണ്ട|അല്ല)$/iu.test(query.trim())) {
      return { kind: "find", query, complete: true };
    }
  }
  const query = FIND.exec(clean)?.[1];
  return query ? { kind: "find", query, complete: false } : { kind: "unsupported" };
}

export function openVisitTasks(tasks: readonly VisitTask[]) {
  return tasks.filter((task) => !task.completed)
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
}

export type TaskMatch = { kind: "matched"; id: string } |
  { kind: "ambiguous" | "needs_permission" | "unavailable" | "aborted" | "none" };

export async function matchVisitTask(
  query: string,
  tasks: readonly VisitTask[],
  allowSemantic: boolean,
  signal: AbortSignal,
  fetcher: typeof fetch,
): Promise<TaskMatch> {
  if (signal.aborted) return { kind: "aborted" };
  const candidates = openVisitTasks(tasks);
  const needle = normalizeCommand(query);
  if (!needle || !candidates.length) return { kind: "none" };
  const exact = candidates.filter(({ text }) => normalizeCommand(text) === needle);
  if (exact.length > 1) return { kind: "ambiguous" };
  if (exact[0]) return { kind: "matched", id: exact[0].id };
  if (!allowSemantic) return { kind: "needs_permission" };
  const request = QuestionMatchesRequest.safeParse({
    // Give short cross-language keywords the same task context regardless of
    // locale. Keep the consultation ranker's existing floor and ambiguity margin.
    questions: [{ text: `Find the visit task about ${query.trim()}`, candidates: candidates.map((_, index) => index) }],
    passages: candidates.map(({ text }) => text),
  });
  if (!request.success) return { kind: "unavailable" };
  try {
    // The existing E5 endpoint takes one query and a bounded list of candidate strings.
    // It needs neither task IDs nor source transcript data to rank those strings.
    const response = await fetcher(apiUrl("/api/question-matches"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request.data),
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    });
    if (!response.ok) return { kind: "unavailable" };
    const result = QuestionMatchesResponse.safeParse(await response.json());
    if (signal.aborted) return { kind: "aborted" };
    if (!result.success || result.data.matches.length !== 1) return { kind: "unavailable" };
    const index = result.data.matches[0];
    if (index === null) return { kind: "ambiguous" };
    const task = candidates[index];
    return task ? { kind: "matched", id: task.id } : { kind: "unavailable" };
  } catch {
    return { kind: signal.aborted ? "aborted" : "unavailable" };
  }
}

export type WalkthroughSource = {
  kind: "quote";
  text: string;
  locale: LocaleCode;
  speaker: "doctor" | "patient" | "unknown";
} | { kind: "manual" | "missing" };

export function walkthroughSource(
  task: VisitTask, revisions: readonly StoredRevision[], profileId: string,
): WalkthroughSource {
  const source = task.source;
  if (!source) return { kind: "manual" };
  const revision = revisions.find((item) => item.profileId === profileId &&
    item.consultationId === source.consultationId && item.revision === source.revision);
  const segment = revision?.segments.find(({ id }) => id === source.segmentId);
  if (!revision || !segment) return { kind: "missing" };
  // The source pointer came from the selected revision. Show the exact saved excerpt
  // if it can still be located verbatim, or the original paragraph it points to.
  const exact = segment.text.includes(task.text) ? task.text : segment.text;
  return {
    kind: "quote", text: exact, locale: revision.locale,
    speaker: segment.attributionSource === "user_labeled" ? segment.speaker : "unknown",
  };
}

export type CompletionPreview = Pick<VisitTask, "id" | "text" | "dueDate">;

export function confirmableTask(preview: CompletionPreview, tasks: readonly VisitTask[]) {
  return tasks.find((task) => task.id === preview.id && !task.completed &&
    task.text === preview.text && task.dueDate === preview.dueDate);
}
