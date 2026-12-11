import type { Metadata } from "next";
import { SignedInRoute } from "@/components/account/SignedInGate";
import { Onboarding } from "@/components/Onboarding";
import { CircleHeader, CircleScreen } from "@/components/circle/CircleScreen";

export const metadata: Metadata = { title: "Circle · Sva" };

export default function CirclePage() {
  return (
    <>
      <CircleHeader />
      <Onboarding>
        <SignedInRoute>
          <CircleScreen />
        </SignedInRoute>
      </Onboarding>
    </>
  );
}
