"use client";

import { SignedInRoute } from "@/components/account/SignedInGate";
import { Composer } from "@/components/blood/Composer";
import { PageHeader } from "@/components/shell/AppShell";
import { useT } from "@/lib/i18n/context";

export default function BloodAskPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("bloodCompose.title")} />
      <div className="stack">
        <SignedInRoute>
          <Composer />
        </SignedInRoute>
      </div>
    </>
  );
}
