"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/context";

// Opens the first-run guide again. Onboarding reads ?onboarding=1 on the home page.
export function ReplayOnboardingButton() {
  const t = useT();
  return (
    <Link href="/?onboarding=1" className="button">
      {t("onboarding.replay")}
    </Link>
  );
}
