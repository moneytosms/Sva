import { describe, expect, it } from "vitest";
import { allowedParts, scopeOf, splitRequest } from "../lib/ayu/scope";

const IN_SCOPE = [
  "What is due today?",
  "When is my next follow-up?",
  "what did the doctor say",
  "remind me in a bit",
  "എന്റെ മരുന്ന് എപ്പോഴാണ്",
  "आज कौन सी दवा है",
];

const OUT_OF_SCOPE = [
  "tell me a joke",
  "write a poem about my medicine",
  "what's the cricket score",
  "book a train ticket to Kochi",
  "write python code",
  "chutkula sunao",
  "ഒരു തമാശ പറയൂ",
  "मौसम कैसा है",
];

describe("scopeOf", () => {
  it.each(IN_SCOPE)("keeps %s in scope", (text) => {
    expect(scopeOf(text)).toEqual({ kind: "in_scope" });
  });

  it.each(OUT_OF_SCOPE)("rejects %s", (text) => {
    expect(scopeOf(text)).toEqual({ kind: "out_of_scope" });
  });

  it("does not match a phrase inside a longer word", () => {
    expect(scopeOf("filmy")).toEqual({ kind: "in_scope" });
    expect(scopeOf("newsletter")).toEqual({ kind: "in_scope" });
  });
});

describe("splitRequest", () => {
  it("splits on a coordinator", () => {
    expect(splitRequest("what is due today and tell me a joke")).toEqual(["what is due today", "tell me a joke"]);
  });

  it("keeps the original casing of each part", () => {
    expect(splitRequest("Take Metformin AND tell me a joke")).toEqual(["Take Metformin", "tell me a joke"]);
  });

  it("keeps at most three parts", () => {
    expect(splitRequest("a; b; c; d")).toHaveLength(3);
  });
});

describe("allowedParts", () => {
  it("keeps only the separable allowed part of a mixed request", () => {
    expect(allowedParts("what is due today and tell me a joke")).toEqual(["what is due today"]);
  });

  it("is empty when nothing is in scope", () => {
    expect(allowedParts("tell me a joke")).toEqual([]);
  });
});
