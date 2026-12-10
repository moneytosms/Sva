import { describe, expect, it } from "vitest";
import { MAX_CHUNK_CHARS, MAX_CHUNKS, splitSentences } from "../lib/voice/sentences";

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();
const cps = (s: string) => Array.from(s).length;

function lossless(text: string, chunks: string[]) {
  expect(collapse(chunks.join(" "))).toBe(collapse(text));
}

describe("splitSentences", () => {
  it("returns one chunk for one English sentence", () => {
    expect(splitSentences("Take one tablet after breakfast every day.", "en-IN")).toEqual(["Take one tablet after breakfast every day."]);
  });

  it("merges short sentences so three give three or fewer chunks", () => {
    const text = "Yes. Your next visit is on 12 January at the clinic. Bring your reports with you that day.";
    const out = splitSentences(text, "en-IN");
    expect(out.length).toBeLessThanOrEqual(3);
    expect(out[0]).toBe("Yes. Your next visit is on 12 January at the clinic.");
    lossless(text, out);
  });

  it("does not split after Dr. or inside a decimal", () => {
    const text = "Dr. Meera said take 2.5 ml daily. Come back in two weeks.";
    // The second sentence is under MIN_CHUNK_CHARS, so it merges; the split point is what matters.
    expect(splitSentences(text, "en-IN")).toEqual([text]);
    const longer = "Dr. Meera said take 2.5 ml daily. Come back to the clinic in two weeks.";
    expect(splitSentences(longer, "en-IN")).toEqual(["Dr. Meera said take 2.5 ml daily.", "Come back to the clinic in two weeks."]);
  });

  it("does not split after other abbreviations", () => {
    const text = "Mrs. Lakshmi met Mr. Arjun near St. Mary's clinic today. They talked for a while about it.";
    const out = splitSentences(text, "en-IN");
    expect(out[0]).toBe("Mrs. Lakshmi met Mr. Arjun near St. Mary's clinic today.");
    lossless(text, out);
  });

  it("splits Malayalam on . and ?", () => {
    const text = "ഡോക്ടർ എന്താണ് പറഞ്ഞത് എന്ന് അറിയണോ? രാവിലെ ഭക്ഷണത്തിന് ശേഷം ഒരു ഗുളിക കഴിക്കുക. രണ്ടാഴ്ച കഴിഞ്ഞ് വീണ്ടും വരിക.";
    const out = splitSentences(text, "ml-IN");
    expect(out).toEqual([
      "ഡോക്ടർ എന്താണ് പറഞ്ഞത് എന്ന് അറിയണോ?",
      "രാവിലെ ഭക്ഷണത്തിന് ശേഷം ഒരു ഗുളിക കഴിക്കുക.",
      "രണ്ടാഴ്ച കഴിഞ്ഞ് വീണ്ടും വരിക.",
    ]);
  });

  it("splits Hindi on the danda", () => {
    const text = "नाश्ते के बाद एक गोली लेनी है। दो हफ्ते बाद फिर से आना है।";
    expect(splitSentences(text, "hi-IN")).toEqual(["नाश्ते के बाद एक गोली लेनी है।", "दो हफ्ते बाद फिर से आना है।"]);
  });

  it("splits on newlines", () => {
    const text = "Verified instructions from your visit\nFrom the transcript, not verified";
    expect(splitSentences(text, "en-IN")).toEqual(["Verified instructions from your visit", "From the transcript, not verified"]);
  });

  it("splits a long run without punctuation at spaces, at most 200 code points each", () => {
    const words: string[] = [];
    while (cps(words.join(" ")) < 450) words.push("ഗുളിക");
    const text = words.join(" ");
    const out = splitSentences(text, "ml-IN");
    expect(out.length).toBeGreaterThan(2);
    for (const c of out) expect(cps(c)).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
    for (const c of out) expect(c.split(" ").every((w) => w === "ഗുളിക")).toBe(true);
    lossless(text, out);
  });

  it("prefers the last comma before the limit", () => {
    const text = `${"a ".repeat(70).trim()}, ${"b ".repeat(70).trim()}`;
    const out = splitSentences(text, "en-IN");
    expect(out[0].endsWith(",")).toBe(true);
    lossless(text, out);
  });

  it("returns nothing for empty or whitespace input", () => {
    expect(splitSentences("", "en-IN")).toEqual([]);
    expect(splitSentences("  \n\t ", "en-IN")).toEqual([]);
  });

  it("never exceeds MAX_CHUNKS for a 500 character text and loses nothing", () => {
    const text = Array.from({ length: 60 }, (_, i) => `Ok ${i}.`).join(" ").slice(0, 500);
    const out = splitSentences(text, "en-IN");
    expect(out.length).toBeLessThanOrEqual(MAX_CHUNKS);
    lossless(text, out);
  });

  it("counts by code point, not UTF-16 length", () => {
    const text = "😀".repeat(150) + " " + "😀".repeat(150);
    const out = splitSentences(text, "en-IN");
    expect(out).toHaveLength(2);
    for (const c of out) expect(cps(c)).toBe(150);
  });

  it("keeps medicine names and wording exactly", () => {
    const text = "Metformin 500 mg, one tablet after dinner. Telmisartan 40 mg in the morning.";
    const out = splitSentences(text, "en-IN");
    expect(out).toEqual(["Metformin 500 mg, one tablet after dinner.", "Telmisartan 40 mg in the morning."]);
  });
});
