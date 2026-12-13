import { navigate, type LocaleContext } from "./navigation";
export async function shareWithCircle(_args: Record<string, unknown>, ctx: LocaleContext) {
  return navigate("/circle/sharing", "agentExtra.sharingOpened", ctx);
}
