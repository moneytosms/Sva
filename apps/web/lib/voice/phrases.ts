import type { LocaleCode } from "@/lib/db/profiles";
import manifest from "./phrases.manifest.json";
import phrases from "./phrases.json";

// Spoken and shown verbatim: captions must always match the audio.
// Edit phrases.json, then run assets/pipeline/voice/render.sh.
export const PHRASE_IDS = [
  "welcome",
  "listening",
  "not_heard",
  "mic_blocked",
  "recording_consent",
  "recording_stopped",
  "check_before_saving",
  "try_again",
  "ask_examples",
  "urgent_112",
] as const;
export type PhraseId = (typeof PHRASE_IDS)[number];

export function phraseText(id: PhraseId, locale: LocaleCode): string {
  const p = phrases.phrases.find((x) => x.id === id && x.locale === locale);
  if (!p) throw new Error(`no phrase ${id} for ${locale}`);
  return p.text;
}

// Pre-rendered audio for exactly this text, or null (then live speech is used).
export function prerenderedFor(text: string, locale: string): string | null {
  return manifest.items.find((i) => i.locale === locale && i.text === text)?.file ?? null;
}

export const VOICE_ATTRIBUTION = "Natural voice: Piper, synthetic speech, not a recording of a person.";
