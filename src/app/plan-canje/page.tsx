import type { Metadata } from "next";
import Image from "next/image";
import { TradeInForm } from "@/components/forms/trade-in-form";
import { PageIntro } from "@/components/layout/page-intro";
import { formatUsd, productTitle, type PublicProduct } from "@/domain/product";
import { getPublicProducts } from "@/services/catalog";
import tradeImage from "../../../public/img/canje.webp";

export const metadata: Metadata = {
  title: "Plan canje: entregá tu iPhone como parte de pago",
  description: "Contanos qué iPhone tenés y cómo está. Lo evalúa una persona, te pasamos la cotización y pagás solo la diferencia.",
  alternates: { canonical: "/plan-canje" },
};

const label = (p: PublicProduct) => `${productTitle(p)}, ${p.color.toLowerCase()}, ${p.condition}, ${formatUsd(p.priceUsd)}`;

export default async function TradeInPage({ searchParams }: PageProps<"/plan-canje">) {
  const [products, params] = await Promise.all([getPublicProducts(), searchParams]);
  const preselected = products.find((p) => p.slug === params.equipo);
  return (
    <>
      <PageIntro title="Tu iPhone actual vale plata.">
        <p>Respondé cinco pasos cortos. Una persona evalúa tu equipo y te pasa la cotización; pagás solo la diferencia.</p>
      </PageIntro>
      <div className="shell grid gap-12 pb-28 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <div className="self-start rounded-panel bg-mist p-6 sm:p-10">
          <TradeInForm available={products.map(label)} preselected={preselected && label(preselected)} />
        </div>
        <aside>
          <Image src={tradeImage} alt="" sizes="(min-width: 1024px) 28rem, 90vw" className="hidden w-full lg:block" />
          <h2 className="text-heading lg:mt-8">Qué mejora la cotización</h2>
          <ul className="mt-4 grid list-disc gap-2 pl-5 text-soft marker:text-leaf">
            <li>Que la información coincida con el equipo cuando lo revisemos.</li>
            <li>Contar las reparaciones, aunque ya estén resueltas.</li>
            <li>Mandar fotos del frente, el dorso y los bordes.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
