import { GuideAnswerRequest, GuideAnswerResponse, type GuideAnswerMatch } from "@sva/contracts";
import type { SpeechLocale } from "./speech";

export function createGuidesClient(origin: string, request: typeof fetch = fetch) {
  return {
    async answer(question: string, locale: SpeechLocale): Promise<GuideAnswerMatch | null> {
      try {
        const body = GuideAnswerRequest.parse({ sessionId: crypto.randomUUID(), question, locale });
        const response = await request(new URL("/v1/guides/answer", origin), {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(8000),
        });
        if (!response.ok || response.redirected) return null;
        return GuideAnswerResponse.parse(await response.json()).answer;
      } catch {
        return null;
      }
    },
  };
}
