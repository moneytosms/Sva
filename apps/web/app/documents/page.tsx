import type { Metadata } from "next";
import { DocumentWallet } from "@/components/documents/DocumentWallet";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/shell/AppShell";

export const metadata: Metadata = { title: "Documents · Sva" };

export default function DocumentsPage() {
  return (
    <>
      <PageHeader title="Documents" />
      <Onboarding>
        <section className="card glass" aria-label="Document wallet">
          <DocumentWallet />
        </section>
      </Onboarding>
    </>
  );
}
