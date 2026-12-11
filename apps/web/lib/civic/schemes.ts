import type { Guide } from "./guideSchema";
import { allBlocks, GUIDES, type GuideBlockEntry } from "./guides";

export const SCHEME_GUIDE_IDS = ["pm-jay", "ayushman-vay-vandana", "kasp-karunya", "abha", "esanjeevani"] as const;

export function loadSchemeGuides(guides: readonly Guide[] = GUIDES) {
  const covered: Guide[] = [];
  const notCoveredIds: (typeof SCHEME_GUIDE_IDS)[number][] = [];
  for (const id of SCHEME_GUIDE_IDS) {
    const guide = guides.find((entry) => entry.id === id);
    if (guide) covered.push(guide);
    else notCoveredIds.push(id);
  }
  return { covered, notCoveredIds };
}

type State = "kerala" | "other";
export type AgePrecheckResult = {
  outcome: "age_70_plus_national" | "under_70_check_other_schemes" | "incomplete";
  evidence: GuideBlockEntry[];
};

export function evaluateAgePrecheck({ ageYears, state }: {
  ageYears: number | null;
  state: State | null;
}): AgePrecheckResult {
  if (ageYears === null || !Number.isSafeInteger(ageYears) || ageYears < 0 || state === null) {
    return { outcome: "incomplete", evidence: [] };
  }

  const ids = ["ayushman-vay-vandana.what.1"];
  if (state === "kerala") {
    ids.push("ayushman-vay-vandana.kerala_status.1", "kasp-karunya.eligibility.1");
  }
  const blocks = allBlocks();
  return {
    outcome: ageYears >= 70 ? "age_70_plus_national" : "under_70_check_other_schemes",
    evidence: ids.flatMap((id) => blocks.filter(({ block }) => block.id === id)),
  };
}

export function checklistHrefForScheme(guideId: string): string | null {
  return ["pm-jay", "ayushman-vay-vandana", "kasp-karunya"].includes(guideId)
    ? "/checklists?checklist=pmjay-kasp-paperwork"
    : null;
}
