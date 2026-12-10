"use client";

import { PageHeader } from "@/components/shell/AppShell";
import { useI18n } from "@/lib/i18n/context";

// Server page files cannot call hooks, so the translated title lives in this small client component.
export function ConsultationHeader() {
  const { t } = useI18n();
  return <PageHeader title={t("consultation.page.title")} />;
}
