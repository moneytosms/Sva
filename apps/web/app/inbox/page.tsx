import type { Metadata } from "next";
import { InboxView } from "@/components/inbox/InboxView";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/shell/AppShell";

export const metadata: Metadata = { title: "Inbox · Sva" };

export default function InboxPage() {
  return (
    <>
      <PageHeader title="Inbox" />
      <Onboarding>
        <InboxView />
        {/* Mount point for the Telegram relay pull (#156). */}
      </Onboarding>
    </>
  );
}
