import { navigate, type LocaleContext } from "./navigation";
export async function prepareVisit(_args: Record<string, unknown>, ctx: LocaleContext) {
  return navigate("/summary", "agentExtra.visitOpened", ctx);
}
