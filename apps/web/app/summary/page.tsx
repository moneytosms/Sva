import type { Metadata } from "next";
import { PreVisitSummary, SummaryHeader } from "@/components/PreVisitSummary";

export const metadata: Metadata = { title: "Pre-visit summary · Sva" };

export default function SummaryPage() {
  return (
    <>
      <SummaryHeader />
      <div className="card glass print-plain">
        <PreVisitSummary />
      </div>
    </>
  );
}
