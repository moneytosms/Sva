import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createUrgentPlayer } from "../components/ayu/UrgentAudio";
import { sos } from "../lib/i18n/messages/sos";
import { createT } from "../lib/i18n/t";
import manifest from "../lib/voice/phrases.manifest.json";
import phrases from "../lib/voice/phrases.json";
import { PHRASE_IDS, phraseText, prerenderedFor, VOICE_ATTRIBUTION } from "../lib/voice/phrases";
import type { AudioLike, PlayerState } from "../lib/voice/player";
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
      if (p.locale === "en-IN" || p.id === "welcome" || p.id === "urgent_112") continue;
      expect(p.review.fluentReview, `${p.id}.${p.locale}`).toBe("pending");
    }
    for (const locale of ["ml-IN", "hi-IN"] as const) {
      const urgent = phrases.phrases.find((p) => p.id === "urgent_112" && p.locale === locale);
      expect(urgent?.review.fluentReview).toBe("approved");
      expect(urgent?.review.reviewer).toBe("@nidheerakesh");
      expect(urgent?.review.reviewedAt).toBe("2026-12-11");
    }
  });

  it("only urgent_112 carries digits or the urgent number", () => {
    for (const p of phrases.phrases) {
      if (p.id === "urgent_112") expect(p.text, `${p.id}.${p.locale}`).toContain("112");
      else expect(p.text, `${p.id}.${p.locale}`).not.toMatch(/\d/);
    }
  });

  it("urgent_112 matches today.urgent.message byte for byte and resolves its pre-rendered file", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"] as const) {
      const message = createT(locale)("today.urgent.message");
      expect(phraseText("urgent_112", locale)).toBe(message);
      expect(prerenderedFor(message, locale)).toBe(`/audio/phrases/urgent_112.${locale}.m4a`);
    }
  });
});

describe("UrgentAudio", () => {
  const src = readFileSync(join(__dirname, "..", "components", "ayu", "UrgentAudio.tsx"), "utf-8");

  it("requires a press, shows caption and attribution, and never uses autoplay", () => {
    expect(src).not.toMatch(/autoPlay|autoplay/);
    expect(src).toContain('phraseText("urgent_112", locale)');
    expect(src).toContain('className="ayu-caption"');
    expect(src).toContain("VOICE_ATTRIBUTION");
    expect(VOICE_ATTRIBUTION).toContain("Piper");
    expect(sos.en["sos.urgentAudio.play"]).toBe("Play the message");
    expect(sos.en["sos.urgentAudio.failed"]).toBe("Audio could not play. Read the message above.");
  });

  it("plays pre-rendered audio without calling /api/speak and enters error if the file fails", async () => {
    const fakeAudio = (): AudioLike => ({
      src: "",
      onended: null,
      onerror: null,
      play: () => Promise.resolve(),
      pause: () => {},
    });

    const statesOk: PlayerState[] = [];
    const fetchOk = vi.fn<typeof fetch>(async () => new Response(new Uint8Array([0, 0, 0, 0]), { headers: { "content-type": "audio/mp4" } }));
    const okPlayer = createUrgentPlayer((s) => statesOk.push(s), {
      fetch: fetchOk,
      createAudio: fakeAudio,
      createUrl: () => "blob:1",
      revokeUrl: () => {},
    });

    const enMessage = createT("en-IN")("today.urgent.message");
    await okPlayer.speak(enMessage, "en-IN");
    expect(fetchOk).toHaveBeenCalledTimes(1);
    expect(fetchOk.mock.calls[0][0]).toBe("/audio/phrases/urgent_112.en-IN.m4a");
    expect(statesOk).toContain("playing");

    const statesErr: PlayerState[] = [];
    const fetchFail = vi.fn<typeof fetch>(async () => {
      throw new Error("network blocked");
    });
    const errPlayer = createUrgentPlayer((s) => statesErr.push(s), {
      fetch: fetchFail,
      createAudio: fakeAudio,
      createUrl: () => "blob:2",
      revokeUrl: () => {},
    });

    await errPlayer.speak(enMessage, "en-IN");
    expect(fetchFail).toHaveBeenCalledTimes(1);
    expect(fetchFail.mock.calls[0][0]).toBe("/audio/phrases/urgent_112.en-IN.m4a");
    expect(statesErr.at(-1)).toBe("error");
  });
});
