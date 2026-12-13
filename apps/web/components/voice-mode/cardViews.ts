// Views for card kinds added outside AgentCardView (#461). A registered view wins over the built-in one.
import type { ComponentType } from "react";
import type { AgentCard } from "@/lib/agent/registry";

export type CardViewProps = { card: AgentCard };

const views = new Map<string, ComponentType<CardViewProps>>();

export function registerCardView(kind: string, view: ComponentType<CardViewProps>): void {
  views.set(kind, view);
}

export const cardViewFor = (kind: string): ComponentType<CardViewProps> | undefined => views.get(kind);
