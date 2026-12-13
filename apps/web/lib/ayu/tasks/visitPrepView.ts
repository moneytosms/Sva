import type { Summary } from "@/lib/plan/summary";

// buildSummary emits these three sections in this order, regardless of locale.
// IDs always refer to the original snapshot, not the current filtered positions.
export const sectionKeys = ["verified", "reports", "review"] as const;
export type SectionKey = typeof sectionKeys[number];
export const itemKey = (section: number, group: number, item: number) => [section, group, item].join(":");

export function filterSummary(s: Summary, sections: Set<SectionKey>, removed: Set<string>): Summary {
  return {
    ...s,
    sections: s.sections.flatMap((section, si) => sections.has(sectionKeys[si]) ? [{
      ...section,
      groups: section.groups.map((group, gi) => ({
        ...group,
        items: group.items.filter((_, ii) => !removed.has(itemKey(si, gi, ii))),
      })),
    }] : []),
  };
}
