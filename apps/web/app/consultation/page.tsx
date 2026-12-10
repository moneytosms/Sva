import type { Metadata } from "next";
import { ConsultationHeader } from "@/components/consultation/ConsultationHeader";
import { ConsultationWorkspace } from "@/components/consultation/ConsultationWorkspace";

export const metadata: Metadata = { title: "Consultation · Sva" };

export default function ConsultationPage() {
  return (
    <>
      <ConsultationHeader />
      <ConsultationWorkspace />
    </>
  );
}
