"use client";

import { useT } from "@/lib/i18n/context";

export function NeverPay() {
  const t = useT();
  return <p className="notice">{t("blood.never.body")}</p>;
}
