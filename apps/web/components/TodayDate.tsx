"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/i18n/t";
import { useLocale } from "@/lib/i18n/context";

const noop = () => () => {};
const OPTS: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" };

export function TodayDate() {
  const locale = useLocale();
  const label = useSyncExternalStore(noop, () => formatDate(new Date(), locale, "Asia/Kolkata", OPTS), () => "");
  return <p className="date">{label}</p>;
}
