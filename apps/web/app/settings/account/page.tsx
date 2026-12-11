import type { Metadata } from "next";
import { AccountDetail } from "@/components/settings/SettingsDetails";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function Page() {
  return <AccountDetail />;
}
