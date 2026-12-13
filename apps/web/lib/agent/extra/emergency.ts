import { navigate, type LocaleContext } from "./navigation";
export async function showEmergencyCard(_args: Record<string, unknown>, ctx: LocaleContext) {
  return navigate("/emergency", "agentExtra.emergencyOpened", ctx);
}
