import type { Metadata } from "next";
import { InboxHeader, InboxView } from "@/components/inbox/InboxView";
import { RelayPull } from "@/components/inbox/RelayPull";
import { Onboarding } from "@/components/Onboarding";

export const metadata: Metadata = { title: "Inbox · Sva" };

export default function InboxPage() {
  return (
    <>
      <InboxHeader />
      <Onboarding>
        <InboxView />
        <RelayPull />
      </Onboarding>
    </>
  );
}
