// Plain data for the core tool results; no JSX. Each is assignable to the open AgentCard.
import type { District, PlaceCategory } from "@/lib/civic/placeSchema";
import type { DoseState } from "@/lib/plan/occurrences";
import type { Summary } from "@/lib/plan/summary";

export type MedicinesCard = {
  kind: "medicines";
  items: { medicationId: string; name: string; strength: string | null; dose: string; times: string[]; meal: string | null }[];
};
export type TodayCard = {
  kind: "today";
  items: { occurrenceId: string; medicationId: string; name: string; dose: string; time: string; state: DoseState }[];
};
export type PlacesCard = {
  kind: "places";
  category: PlaceCategory;
  district: District | null;
  href: string;
  // null: not asked for. false: asked, but no listed place records wheelchair access.
  accessibleMatched: boolean | null;
  handoffUrl?: string | null;
  items: { id: string; name: string; address: string; phone: string | null; hours: string | null; mapUrl: string }[];
};
export type NavigateCard = { kind: "navigate"; path: string };
export type TranscriptCard = { kind: "transcript"; consultationId: string; segments: { speaker: "doctor" | "patient" | "unknown"; text: string }[] };
export type ProposalCard = { kind: "proposal"; proposalId: string; fields: { field: string; value: string | null; answer?: "yes" | "no" }[] };
export type SummaryCard = { kind: "summary"; summary: Summary };
export type DoseLoggedCard = { kind: "dose_logged"; name: string; status: "taken" | "skipped"; time: string; created: boolean };

export type CoreCard =
  | MedicinesCard | TodayCard | PlacesCard | NavigateCard | TranscriptCard | ProposalCard | SummaryCard | DoseLoggedCard;
