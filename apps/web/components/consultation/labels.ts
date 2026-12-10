import type { TranscriptSegment } from "@sva/contracts";
import type { ConsultationDraft } from "@/lib/consultation/model";
import { createT, formatDateTime, type TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";

// The English default keeps callers outside React (and their tests) on the same wording.
const en = createT("en-IN");

export const LOCALE_NAMES = { "en-IN": "English", "ml-IN": "മലയാളം", "hi-IN": "हिन्दी" } as const;
export const LANG = { "en-IN": "en", "ml-IN": "ml", "hi-IN": "hi" } as const;

export const sourceLabel = (d: Pick<ConsultationDraft, "source">, t: TFunction = en) =>
  d.source === "fixture"
    ? t("consultation.source.fixture")
    : d.source === "local"
      ? t("consultation.source.local")
      : d.source === "cloud"
        ? t("consultation.source.cloud")
        : t("consultation.source.manual");

export const retentionLabel = (d: Pick<ConsultationDraft, "retained">, t: TFunction = en) =>
  d.retained ? t("consultation.retention.kept") : t("consultation.retention.notKept");

export function speakerLabel(s: Pick<TranscriptSegment, "speaker" | "attributionSource">, t: TFunction = en): string {
  if (s.speaker === "unknown") return t("consultation.speaker.unknown");
  const labeled = s.attributionSource === "user_labeled";
  if (s.speaker === "doctor") return t(labeled ? "consultation.speaker.doctorLabeled" : "consultation.speaker.doctor");
  return t(labeled ? "consultation.speaker.patientLabeled" : "consultation.speaker.patient");
}

export const formatTime = (iso: string, locale: LocaleCode = "en-IN") => formatDateTime(iso, locale);
