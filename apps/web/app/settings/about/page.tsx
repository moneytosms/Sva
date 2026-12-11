import type { Metadata } from "next";
import { AboutDetail } from "@/components/settings/SettingsDetails";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function Page() {
  return <AboutDetail />;
}
