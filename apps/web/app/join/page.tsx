import type { Metadata } from "next";
import { SignedInRoute } from "@/components/account/SignedInGate";
import { JoinHeader, JoinScreen } from "@/components/circle/JoinScreen";

export const metadata: Metadata = { title: "Join · Sva" };

export default function JoinPage() {
  return (
    <>
      <JoinHeader />
      <SignedInRoute>
        <JoinScreen />
      </SignedInRoute>
    </>
  );
}
