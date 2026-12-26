import type { Metadata } from "next";
import { FaqList } from "@/components/commerce/faq-list";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink } from "@/components/ui/button";
import { JsonLd } from "@/components/ui/json-ld";
import { getFaqs } from "@/repositories/content";

export const metadata: Metadata = {
  title: "Preguntas frecuentes",
  description: "Cómo comprar, medios de pago, plan canje, garantía, batería y servicio técnico en Luzu Store.",
  alternates: { canonical: "/preguntas-frecuentes" },
};

export default async function FaqPage() {
  const faqs = await getFaqs();
  const topics = [...new Set(faqs.map((f) => f.topic))];
  return (
    <>
      <JsonLd
        data={{
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
        }}
      />
      <PageIntro title="Preguntas frecuentes" />
      <div className="shell grid gap-14 pb-28">
        {topics.map((topic) => (
          <section key={topic} className="grid gap-4 lg:grid-cols-[1fr_2.4fr]">
            <h2 className="text-heading">{topic}</h2>
            <FaqList faqs={faqs.filter((f) => f.topic === topic)} />
          </section>
        ))}
        <p className="flex flex-wrap items-center gap-4 text-lg">
          ¿No está tu pregunta? <ButtonLink href="/contacto">Escribinos</ButtonLink>
        </p>
      </div>
    </>
  );
}
