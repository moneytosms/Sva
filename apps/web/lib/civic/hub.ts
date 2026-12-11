import type { MessageKey } from "@/lib/i18n/messages";

export type CivicHubItem = {
  key: "blood" | "scam" | "report" | "places" | "schemes";
  href: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
};

export const CIVIC_HUB_ITEMS = [
  { key: "scam", href: "/help/scam", titleKey: "civic.scam.title", bodyKey: "civic.hub.scamBody" },
  { key: "report", href: "/help/1930", titleKey: "civic.report.title", bodyKey: "civic.hub.reportBody" },
  { key: "blood", href: "/blood", titleKey: "civic.hub.bloodTitle", bodyKey: "civic.hub.bloodBody" },
  { key: "places", href: "/help/places", titleKey: "civic.hub.placesTitle", bodyKey: "civic.hub.placesBody" },
  { key: "schemes", href: "/help/schemes", titleKey: "schemes.title", bodyKey: "schemes.intro" },
] as const satisfies readonly CivicHubItem[];
