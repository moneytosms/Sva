"use client";

import { useT } from "@/lib/i18n/context";

export function NeverPay() {
  const t = useT();
  return (
    <section className="notice" aria-labelledby="blood-never-pay">
      <strong id="blood-never-pay">{t("blood.never.title")}</strong>
      <p>{t("blood.never.body")}</p>
    </section>
  );
}
