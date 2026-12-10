import { Onboarding } from "@/components/Onboarding";
import { ChecklistHeader, ChecklistView } from "@/components/checklists/ChecklistView";

export default function ChecklistsPage() {
  return <><ChecklistHeader /><Onboarding><ChecklistView /></Onboarding></>;
}
