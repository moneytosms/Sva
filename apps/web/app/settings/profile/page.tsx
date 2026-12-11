import type { Metadata } from "next";
import { ProfileDetail } from "@/components/settings/SettingsDetails";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function Page() {
  return <ProfileDetail />;
}
