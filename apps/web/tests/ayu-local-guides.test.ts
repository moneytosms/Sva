import { GuideAnswerMatch } from "@sva/contracts";
import { describe, expect, it } from "vitest";
import pmJay from "@/content/guides/pm-jay.json";
import { localGuideAnswer } from "@/lib/ayu/localGuides";
import { scopeOf } from "@/lib/ayu/scope";

describe("localGuideAnswer", () => {
  it("returns the matching PM-JAY block verbatim with its citation from title words", () => {
    const applySection = pmJay.sections.find((s) => s.id === "apply");
    const applyBlock = applySection?.blocks[0];
    if (!applySection || !applyBlock) throw new Error("Missing pm-jay apply block");

    const question = `${applySection.heading} for ${pmJay.title}?`;
    const match = localGuideAnswer(question, "en-IN");

    expect(match).not.toBeNull();
    expect(GuideAnswerMatch.safeParse(match).success).toBe(true);
    expect(match?.guideId).toBe(pmJay.id);
    expect(match?.guideTitle).toBe(pmJay.title);
    expect(match?.sectionHeading).toBe(applySection.heading);
    expect(match?.blockId).toBe(applyBlock.id);
    expect(match?.text).toBe(applyBlock.text);
    expect(Buffer.from(match!.text, "utf8").equals(Buffer.from(applyBlock.text, "utf8"))).toBe(true);
    expect(match?.caveat).toBe(applyBlock.caveat);
    expect(match?.lastVerified).toBe(pmJay.lastVerified);
    expect(match?.sources).toHaveLength(applyBlock.sourceIds.length);
  });

  it("never matches off-topic text", () => {
    expect(scopeOf("tell me a joke")).toEqual({ kind: "out_of_scope" });
    expect(localGuideAnswer("tell me a joke", "en-IN")).toBeNull();

    const mixedOffTopic = `write a poem about ${pmJay.title} check apply`;
    expect(scopeOf(mixedOffTopic)).toEqual({ kind: "out_of_scope" });
    expect(localGuideAnswer(mixedOffTopic, "en-IN")).toBeNull();
  });

  it.each(["Ayushman", "PM-JAY", "hospital", "pre-existing"])(
    "returns null for one-word question %s",
    (word) => {
      expect(localGuideAnswer(word, "en-IN")).toBeNull();
    },
  );

  it("returns null on a tie between blocks", () => {
    expect(localGuideAnswer(pmJay.title, "en-IN")).toBeNull();
    expect(localGuideAnswer("Documents commonly needed at a hospital", "en-IN")).toBeNull();
  });

  it("returns null for empty or stop-word-only questions", () => {
    expect(localGuideAnswer("", "en-IN")).toBeNull();
    expect(localGuideAnswer("what is it?", "en-IN")).toBeNull();
  });
});
