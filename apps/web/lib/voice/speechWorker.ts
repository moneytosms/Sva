import { Locale } from "@sva/contracts";
import { z } from "zod";
import type { LocaleCode } from "@/lib/db/profiles";
import type { SpeechKind } from "@/lib/platform/speech";
import type { PackManifest } from "./packs";

// A binding is compiled into the app, never discovered from cached data or a URL.
// Each engine adapter must own a dedicated module worker that checks its pinned files.
export type SpeechPort = Pick<Worker, "postMessage" | "terminate"> & {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
};
export type WebSpeechBinding = {
  manifest: PackManifest;
  engine: string;
  open: () => SpeechPort;
};

// ADR 0018: no approved engine or model. Installing a pack alone cannot enable speech.
const approved: readonly WebSpeechBinding[] = [];
export function webSpeechBinding(locale: LocaleCode, kind: SpeechKind) {
  return approved.find(({ manifest }) => manifest.locale === locale && manifest.kind === kind);
}

export type SpeechTask =
  | { op: "transcribe"; locale: LocaleCode; payload: Int16Array }
  | { op: "synthesize"; locale: LocaleCode; payload: string };

export const workerReply = z.discriminatedUnion("ok", [
  z.strictObject({ id: z.number().int().positive(), ok: z.literal(false), code: z.string().max(64) }),
  z.strictObject({ id: z.number().int().positive(), ok: z.literal(true), result: z.unknown() }),
]);

const time = z.number().int().min(0).max(30_000);
export const transcriptReply = z.strictObject({
  locale: Locale,
  text: z.string().max(16_384),
  uncertain: z.boolean(),
  words: z.array(z.strictObject({
    text: z.string().min(1).max(512), startMs: time, endMs: time,
  })).max(2_000),
});

export const audioReply = z.instanceof(Blob).refine(
  (blob) => blob.type === "audio/wav" && blob.size >= 44 && blob.size <= 8 * 1024 * 1024,
);
