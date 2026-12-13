import { navigate, type LocaleContext } from "./navigation";
export async function openChecklist(_args: Record<string, unknown>, ctx: LocaleContext) {
  return navigate("/checklists", "agentExtra.checklistOpened", ctx);
}
