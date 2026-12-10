import type { Metadata } from "next";
import { ChecklistLink } from "@/components/checklists/ChecklistView";
import { DocumentsHeader, DocumentWallet } from "@/components/documents/DocumentWallet";
import { Onboarding } from "@/components/Onboarding";

export const metadata: Metadata = { title: "Documents · Sva" };

export default function DocumentsPage() {
  return (
    <>
      <DocumentsHeader />
      <Onboarding>
        <section className="card glass" aria-label="Document wallet">
          <ChecklistLink />
          <DocumentWallet />
        </section>
      </Onboarding>
    </>
  );
}
