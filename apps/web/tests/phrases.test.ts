import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "../lib/voice/phrases.manifest.json";
import phrases from "../lib/voice/phrases.json";
import { PHRASE_IDS, phraseText, prerenderedFor } from "../lib/voice/phrases";
import { prerendered, WELCOME } from "../lib/voice/welcome";

const PUBLIC = join(__dirname, "..", "public");
const AUDIO = join(PUBLIC, "audio", "phrases");
const sha = (d: Buffer) => createHash("sha256").update(d).digest("hex");

describe("pre-rendered Ayu phrases", () => {
  it("every phrase has a manifest item with identical text and its voice", () => {
    for (const p of phrases.phrases) {
      const item = manifest.items.find((i) => i.id === p.id && i.locale === p.locale);
      expect(item, `${p.id}.${p.locale}: run assets/pipeline/voice/render.sh`).toBeDefined();
      expect(item!.text).toBe(p.text);
      const v = phrases.voices[p.locale as keyof typeof phrases.voices];
      expect(item!.engine).toBe(`${v.voice}@${v.revision}`);
      expect(item!.license).toBe(v.license);
    }
    expect(manifest.items).toHaveLength(phrases.phrases.length);
  });

  it("every locale has every phrase id, and no other ids", () => {
    for (const locale of Object.keys(phrases.voices)) {
      for (const id of PHRASE_IDS) {
        expect(phrases.phrases.some((p) => p.id === id && p.locale === locale), `${id}.${locale}`).toBe(true);
      }
    }
    expect(phrases.phrases).toHaveLength(PHRASE_IDS.length * Object.keys(phrases.voices).length);
  });

  it("audio files exist, match their recorded hashes and are MP4 AAC", () => {
    for (const i of manifest.items) {
      const data = readFileSync(join(PUBLIC, i.file));
      expect(sha(data)).toBe(i.sha256);
      expect(i.bytes).toBe(data.length);
      expect(data.subarray(4, 8).toString("latin1")).toBe("ftyp");
      expect(i.synthetic).toBe(true);
      expect(i.durationMs).toBeLessThan(12_000);
    }
  });

  it("audio folder holds only the manifest files and stays under 2 MB", () => {
    const names = readdirSync(AUDIO);
    expect(names.filter((n) => n.endsWith(".m4a"))).toHaveLength(manifest.items.length);
    const total = names.reduce((n, f) => n + statSync(join(AUDIO, f)).size, 0);
    expect(total).toBeLessThanOrEqual(2_000_000);
    expect(existsSync(join(PUBLIC, "audio", "ayu"))).toBe(false);
  });

  it("prerenderedFor returns the file for exact text only", () => {
    for (const p of phrases.phrases) {
      expect(prerenderedFor(p.text, p.locale)).toBe(`/audio/phrases/${p.id}.${p.locale}.m4a`);
      expect(prerenderedFor(p.text + " ", p.locale)).toBeNull();
    }
  });

  it("welcome captions resolve to their audio; edited text does not", () => {
    for (const [locale, w] of Object.entries(WELCOME)) {
      expect(prerendered(w.text, locale)).toBe(`/audio/phrases/welcome.${locale}.m4a`);
      expect(prerendered(w.text + " ", locale)).toBeNull();
    }
  });

  it("welcome keeps the approved Malayalam and Hindi sentences and drops the demo note", () => {
    expect(phraseText("welcome", "en-IN")).not.toMatch(/demo/i);
    expect(phraseText("welcome", "ml-IN")).toBe(
      "നമസ്കാരം, ഞാൻ ആയു. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ നിങ്ങൾക്ക് പരിശോധിക്കാവുന്ന ഒരു കെയർ പ്ലാനായി സ്വ സൂക്ഷിക്കുന്നു.",
    );
    expect(phraseText("welcome", "hi-IN")).toBe(
      "नमस्ते, मैं आयु हूँ। स्व आपके डॉक्टर के निर्देशों को एक केयर प्लान के रूप में रखता है, जिसे आप जाँच सकते हैं।",
    );
  });

  it("new Malayalam and Hindi phrases wait for native review", () => {
    for (const p of phrases.phrases) {
      if (p.locale === "en-IN" || (p.id === "welcome")) continue;
      expect(p.review.fluentReview, `${p.id}.${p.locale}`).toBe("pending");
    }
  });

  it("no pre-rendered line carries digits or the urgent number", () => {
    for (const p of phrases.phrases) expect(p.text, `${p.id}.${p.locale}`).not.toMatch(/\d/);
  });
});
