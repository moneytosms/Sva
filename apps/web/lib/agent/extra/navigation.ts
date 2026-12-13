import type { MessageKey } from "@/lib/i18n/messages";
import { createT } from "@/lib/i18n/t";

export type LocaleContext = { locale: "en" | "hi" | "ml" };
export function navigate(href: string, key: MessageKey, ctx: LocaleContext) {
  return { forModel: { status: "opening" }, card: { kind: "navigate", href }, say: createT(ctx.locale)(key) };
}
