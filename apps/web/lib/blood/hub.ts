import type { MessageKey } from "@/lib/i18n/messages";

export type HubItem = { key: string; href: string; titleKey: MessageKey; needsAccount: boolean };

// Later blood tickets append one item each. Empty means the hub shows only the eligibility check.
export const BLOOD_HUB_ITEMS: HubItem[] = [
  { key: "ask", href: "/blood/ask", titleKey: "bloodCompose.hub.title", needsAccount: false },
  { key: "donor", href: "/blood/donor", titleKey: "donor.title", needsAccount: true },
  { key: "request", href: "/blood/request", titleKey: "bloodRequest.request.title", needsAccount: true },
  { key: "respond", href: "/blood/respond", titleKey: "bloodRequest.respond.title", needsAccount: true },
];
