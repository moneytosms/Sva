"use client";

import { CoachMark } from "@/components/ui/CoachMark";
import { useT } from "@/lib/i18n/context";

// Persisted under the "today" surface; CoachMark renders nothing once dismissed.
export function TodayCoach() {
  const t = useT();
  return (
    <CoachMark
      surface="today"
      steps={[
        { title: t("uxPages.coach.1.title"), body: t("uxPages.coach.1.body") },
        { title: t("uxPages.coach.2.title"), body: t("uxPages.coach.2.body") },
        { title: t("uxPages.coach.3.title"), body: t("uxPages.coach.3.body") },
      ]}
    />
  );
}
