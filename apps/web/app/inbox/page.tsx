import type { Metadata } from "next";
import { InboxHeader, InboxView } from "@/components/inbox/InboxView";
import { Onboarding } from "@/components/Onboarding";

export const metadata: Metadata = { title: "Inbox · Sva" };

export default function InboxPage() {
  return (
    <>
      <InboxHeader />
      <Onboarding>
        <InboxView />
        {/* Mount point for the Telegram relay pull (#156). */}
      </Onboarding>
    </>
  );
}
