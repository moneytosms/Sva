// Audio file intake for the inbox (F-VOX-7). The file is checked on the client, sent once to the
// same-origin /api/transcribe proxy and dropped; only the returned text is kept by the caller.
// Fetch is injected so every refusal is testable without a network.
import { ErrorEnvelope, TranscribeResponse } from "@sva/contracts";
import { type Grant, stillValid } from "@/lib/consent/grants";
import { cleanText } from "@/lib/consultation/segments";
import type { LocaleCode } from "@/lib/db/profiles";
import { MAX_INBOX_CHARS } from "@/lib/db/inbox";
import { apiUrl } from "@/lib/platform/api";
import type { Session } from "@/lib/session/session";

export const MAX_INBOX_BYTES = 20 * 1024 * 1024;
// Same ceiling as consultation capture; the server also checks the decoded length.
export const MAX_NOTE_MS = 120_000;

const TYPES: Record<string, string> = {
  ogg: "audio/ogg",
  opus: "audio/ogg",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  webm: "audio/webm",
};
export const ACCEPTED_EXTENSIONS = Object.keys(TYPES);
// What browsers report for these files; an empty type is allowed because some leave it blank.
const MIME_OK = new Set([
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/webm",
  "video/webm",
]);

export type IngestFailure = "type" | "size" | "empty" | "attestation" | "stale" | "too_long" | "no_speech" | "rejected" | "unavailable" | "invalid_reply";
export type IngestResult = { ok: true; text: string; processingPlace: "local" | "cloud" } | { ok: false; failure: IngestFailure };

export type IngestOptions = {
  session: Session;
  isCurrent: (s: Session) => boolean;
  locale: LocaleCode;
  isConsultation: boolean;
  participantAttestation: boolean;
  // True only when this profile holds a grant for the external provider and the server allows it.
  cloud: boolean;
  // That grant. A reply that arrives after it is revoked is dropped.
  grant?: Grant | null;
  fetch: typeof fetch;
};

const ext = (name: string): string => name.slice(name.lastIndexOf(".") + 1).toLowerCase();

export function refuseFile(f: Pick<File, "name" | "type" | "size">): "type" | "size" | "empty" | null {
  if (!okName(f.name)) return "type";
  const mime = f.type.split(";")[0].trim().toLowerCase();
  if (mime !== "" && !MIME_OK.has(mime)) return "type";
  if (f.size === 0) return "empty";
  if (f.size > MAX_INBOX_BYTES) return "size";
  return null;
}

const okName = (name: string): boolean => name.includes(".") && ACCEPTED_EXTENSIONS.includes(ext(name));

function codeFailure(code: string): IngestFailure {
  if (code === "NO_SPEECH") return "no_speech";
  if (code === "AUDIO_TOO_LONG") return "too_long";
  if (code === "INVALID_INPUT" || code === "CONSENT_REQUIRED" || code === "UNSUPPORTED_MEDIA" || code === "UNSUPPORTED_LOCALE") return "rejected";
  if (code === "INTERNAL_ERROR") return "invalid_reply";
  return "unavailable";
}

// A consultation needs the all-participants attestation before anything is sent. A note that is
// not a consultation uses the single-speaker command purpose (server limit 30 s, see docs/decisions.md).
export async function transcribeInboxFile(file: File, o: IngestOptions): Promise<IngestResult> {
  const refused = refuseFile(file);
  if (refused) return { ok: false, failure: refused };
  if (o.isConsultation && !o.participantAttestation) return { ok: false, failure: "attestation" };
  const live = () => !o.session.signal.aborted && o.isCurrent(o.session);
  if (!live()) return { ok: false, failure: "stale" };
  const cloud = o.cloud;
  const form = new FormData();
  form.set("audio", new File([file], `inbox.${ext(file.name)}`, { type: TYPES[ext(file.name)] }));
  form.set(
    "metadata",
    JSON.stringify({
      purpose: o.isConsultation ? "consultation" : "command",
      sessionId: crypto.randomUUID(),
      localeHint: o.locale,
      processing: cloud ? "cloud" : "local",
      participantAttestation: o.isConsultation && o.participantAttestation,
      externalProcessingConsent: cloud,
    }),
  );
  let status: number;
  let body: unknown;
  try {
    const r = await o.fetch(apiUrl("/api/transcribe"), { method: "POST", body: form, signal: o.session.signal });
    status = r.status;
    body = await r.json().catch(() => null);
  } catch {
    return { ok: false, failure: live() ? "unavailable" : "stale" };
  }
  if (!live() || (o.grant && !stillValid(o.grant))) return { ok: false, failure: "stale" };
  if (status !== 200) {
    const env = ErrorEnvelope.safeParse(body);
    return { ok: false, failure: env.success ? codeFailure(env.data.error.code) : "unavailable" };
  }
  const ok = TranscribeResponse.safeParse(body);
  const accepted: string[] = cloud ? ["cloud", "local"] : ["local"];
  if (!ok.success) return { ok: false, failure: "unavailable" };
  if (!accepted.includes(ok.data.source)) return { ok: false, failure: "invalid_reply" };
  const text = cleanText(ok.data.segments.map((s) => cleanText(s.text)).filter(Boolean).join(" ")).slice(0, MAX_INBOX_CHARS);
  if (text === "") return { ok: false, failure: "no_speech" };
  return { ok: true, text, processingPlace: ok.data.source === "cloud" ? "cloud" : "local" };
}
