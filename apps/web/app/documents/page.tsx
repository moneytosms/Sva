import type { Metadata } from "next";
import { DocumentsHeader, DocumentWallet } from "@/components/documents/DocumentWallet";
import { Onboarding } from "@/components/Onboarding";

export const metadata: Metadata = { title: "Documents · Sva" };

export default function DocumentsPage() {
  return (
    <>
      <DocumentsHeader />
      <Onboarding>
        <section className="card glass" aria-label="Document wallet">
          <DocumentWallet />
        </section>
      </Onboarding>
    </>
  );
}
