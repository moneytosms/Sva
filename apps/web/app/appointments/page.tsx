import type { Metadata } from "next";
import { VisitsTimeline } from "@/components/FollowUps";
import { Onboarding } from "@/components/Onboarding";
import { VisitsHeading } from "@/components/VisitPreparation";

export const metadata: Metadata = { title: "Visits · Sva" };

export default function AppointmentsPage() {
  return (
    <>
      <VisitsHeading />
      <Onboarding>
        <VisitsTimeline />
      </Onboarding>
    </>
  );
}
