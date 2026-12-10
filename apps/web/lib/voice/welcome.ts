import type { LocaleCode } from "@/lib/db/profiles";
import { phraseText, prerenderedFor, VOICE_ATTRIBUTION } from "./phrases";
import phrases from "./phrases.json";

// Kept as re-exports so AyuWelcome.tsx needs no edit. MMS_ATTRIBUTION now carries the Piper line.
type Phrase = { lang: string; text: string };

export const WELCOME = Object.fromEntries(
  phrases.phrases.filter((p) => p.id === "welcome").map((p) => [p.locale, { lang: p.lang, text: phraseText("welcome", p.locale as LocaleCode) }]),
) as Record<LocaleCode, Phrase>;

export const prerendered = prerenderedFor;
export const MMS_ATTRIBUTION = VOICE_ATTRIBUTION;
