import type { Metadata } from "next";
import { AdvisorForm } from "@/components/forms/advisor-form";
import { PageIntro } from "@/components/layout/page-intro";

export const metadata: Metadata = {
  title: "Encontrá tu iPhone ideal",
  description: "Siete preguntas sobre presupuesto y uso. Te mostramos hasta tres equipos disponibles, con ventajas y limitaciones de cada uno.",
  alternates: { canonical: "/asesor" },
};

export default function AdvisorPage() {
  return (
    <>
      <PageIntro title="Encontrá tu iPhone ideal">
        <p>Siete preguntas. Te mostramos hasta tres equipos disponibles y te decimos también qué no te va a gustar de cada uno.</p>
      </PageIntro>
      <div className="shell pb-28"><AdvisorForm /></div>
    </>
  );
}
