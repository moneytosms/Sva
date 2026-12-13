import { navigate, type LocaleContext } from "./navigation";
export async function askForBlood(_args: Record<string, unknown>, ctx: LocaleContext) {
  return navigate("/blood/ask", "agentExtra.bloodOpened", ctx);
}
