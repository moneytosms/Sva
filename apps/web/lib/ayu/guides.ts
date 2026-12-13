import { GuideAnswerRequest, GuideAnswerResponse, type GuideAnswerMatch } from "@sva/contracts";
import type { LocaleCode } from "@/lib/i18n/types";
import { apiUrl } from "@/lib/platform/api";
import { askAyu, checkQuestion, type AskDeps, type Asked } from "./ask";
import { localGuideAnswer } from "./localGuides";
import { allowedParts, splitRequest } from "./scope";

// Leave questions about personal readings, symptoms and medication with the intent response.
const CLINICAL_CUES = /\b(dose|dosage|blood pressure|bp|blood sugar|blood glucose)\b|\b(my|i have) (fever|pain|cough|rash|dizziness|vomiting)\b|ഡോസ്|രക്തസമ്മർദ്ദം|खुराक|डोज|ब्लड प्रेशर|ब्लड शुगर/iu;

export type GuideAsked =
  | { kind: "guide"; answer: GuideAnswerMatch }
  | { kind: "out_of_corpus" }
  | { kind: "guide_unavailable" }
  | { kind: "aborted" };

export async function askGuide(
  question: string, locale: LocaleCode, sessionId: string, signal: AbortSignal, deps: AskDeps,
): Promise<GuideAsked> {
  if (signal.aborted) return { kind: "aborted" };
  const request = GuideAnswerRequest.safeParse({ sessionId, question, locale });
  if (!request.success) return { kind: "out_of_corpus" };
  try {
    const response = await deps.fetch(apiUrl("/api/guides/answer"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request.data),
      signal,
    });
    const body: unknown = response.ok ? await response.json() : null;
    if (signal.aborted) return { kind: "aborted" };
    const parsed = GuideAnswerResponse.safeParse(body);
    if (!parsed.success) return { kind: "guide_unavailable" };
    return parsed.data.status === "answered"
      ? { kind: "guide", answer: parsed.data.answer }
      : { kind: "out_of_corpus" };
  } catch {
    if (signal.aborted) return { kind: "aborted" };
    const answer = localGuideAnswer(question, locale);
    return answer ? { kind: "guide", answer } : { kind: "guide_unavailable" };
  }
}

export async function askAyuWithGuides(
  raw: string, locale: LocaleCode, sessionId: string, signal: AbortSignal, deps: AskDeps, mayAskGuide: boolean,
): Promise<Asked | GuideAsked> {
  const asked = await askAyu(raw, locale, sessionId, signal, deps);
  if (mayAskGuide && asked.kind === "result" && !asked.offline
    && asked.result.intent === "UNSUPPORTED" && asked.result.slots.reason === "unrecognized") {
    const checked = checkQuestion(raw);
    if (!checked.ok) return asked;
    // Match askAyu's scope filtering so an off-topic clause never reaches the guide service.
    const allowed = allowedParts(checked.text);
    if (allowed.length === 0) return asked;
    const question = allowed.length === splitRequest(checked.text).length ? checked.text : allowed[0];
    if (!CLINICAL_CUES.test(question)) return askGuide(question, locale, sessionId, signal, deps);
  }
  return asked;
}
