import { createT } from "@/lib/i18n/t";
import { navigate, type LocaleContext } from "./navigation";
export async function setLanguage(args: Record<string, unknown>, ctx: LocaleContext) {
  if (args.locale !== "en" && args.locale !== "hi" && args.locale !== "ml") {
    return { forModel: { status: "invalid" }, say: createT(ctx.locale)("agentExtra.unavailable") };
  }
  return navigate("/settings/language", "agentExtra.languageOpened", ctx);
}
