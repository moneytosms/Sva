import type { Metadata } from "next";
import { ProcessingDetail } from "@/components/settings/ProcessingSection";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function Page() {
  return <ProcessingDetail />;
}
