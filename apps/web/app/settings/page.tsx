import type { Metadata } from "next";
import { SettingsScreen } from "@/components/settings/SettingsScreen";

import { ShowcaseSection } from "@/components/showcase/ShowcaseSection";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function SettingsPage() {
  return <><SettingsScreen /><ShowcaseSection /></>;
}
