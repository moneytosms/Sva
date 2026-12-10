import type { MessageKey } from "@/lib/i18n/messages";

export type HubItem = { key: string; href: string; titleKey: MessageKey; bodyKey: MessageKey; needsAccount: boolean };

// Later blood tickets append one item each. Empty means the hub renders no list.
export const BLOOD_HUB_ITEMS: HubItem[] = [];
