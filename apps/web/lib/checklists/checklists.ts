import hospital from "@/content/checklists/hospital-admission.json";
import insurance from "@/content/checklists/insurance-claim.json";
import schemes from "@/content/checklists/pmjay-kasp-paperwork.json";
import { Checklist } from "./schema";

export const CHECKLISTS: readonly Checklist[] = [hospital, insurance, schemes].map((value) => Checklist.parse(value));
export const getChecklist = (id: string) => CHECKLISTS.find((checklist) => checklist.id === id);
