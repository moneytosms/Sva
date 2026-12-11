"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ReportCard } from "@/components/civic/ReportCard";
import styles from "@/components/civic/civic.module.css";
import { PageHeader } from "@/components/shell/AppShell";
import { useT } from "@/lib/i18n/context";

export default function Report1930Page() {
  const t = useT();
  return (
    <div className="stack">
      <PageHeader title={t("civic.report.title")} />
      <Link href="/help" className={`button ${styles.back}`}>
        <ArrowLeft size={16} aria-hidden="true" /> {t("civic.guide.back")}
      </Link>
      <ReportCard />
    </div>
  );
}
