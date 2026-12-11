import type { Metadata } from "next";
import { RemindersDetail } from "@/components/settings/SettingsDetails";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function Page() {
  return <RemindersDetail />;
}
