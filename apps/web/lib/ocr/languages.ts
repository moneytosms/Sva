import type { ShortLocale } from "@/lib/i18n/types";
import type { OcrLanguage } from "./types";

export function languagesFor(choice: ShortLocale): OcrLanguage[] {
  if (choice === "ml") return ["eng", "mal"];
  if (choice === "hi") return ["eng", "hin"];
  return ["eng"];
}
