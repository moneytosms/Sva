// Receives the root wire validators at initialization to avoid a circular import.
import { z } from "zod";

export function guideSchemas(
  uuid: z.ZodType<string>,
  date: z.ZodType<string>,
  locale: z.ZodType<"en-IN" | "ml-IN" | "hi-IN">,
  text: (min: number, max: number) => z.ZodType<string>,
) {
  const GuideAnswerRequest = z.strictObject({ sessionId: uuid, question: text(1, 240), locale });
  const GuideCitation = z.strictObject({
    title: text(1, 200),
    publisher: text(1, 200),
    url: text(1, 500).refine((url) => /^https:\/\/[A-Za-z0-9.-]+(?:[/?#][^\s]*)?$/.test(url) && !/\s/.test(url)),
    accessed: date,
    kind: z.enum(["primary", "secondary"]),
  });
  const GuideAnswerMatch = z.strictObject({
    guideId: text(1, 200),
    guideTitle: text(1, 200),
    sectionHeading: text(1, 200),
    blockId: text(1, 200),
    text: text(1, 600),
    caveat: text(1, 300).nullable(),
    lastVerified: date,
    sources: z.array(GuideCitation).min(1),
  });
  const response = {
    schemaVersion: z.literal("1.0"),
    requestId: uuid,
    processingPlace: z.literal("sva_server"),
  };
  const GuideAnswerResponse = z.discriminatedUnion("status", [
    z.strictObject({ ...response, status: z.literal("answered"), answer: GuideAnswerMatch }),
    z.strictObject({ ...response, status: z.literal("out_of_corpus"), answer: z.null() }),
  ]);
  return { GuideAnswerRequest, GuideCitation, GuideAnswerMatch, GuideAnswerResponse };
}
