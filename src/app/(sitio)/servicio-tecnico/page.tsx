import type { Metadata } from "next";
import Image from "next/image";
import { RepairForm } from "@/components/forms/repair-form";
import { PageIntro } from "@/components/layout/page-intro";
import { env } from "@/config/env";
import { FAULTS } from "@/domain/requests";
import serviceImage from "../../../../public/img/servicio.webp";

export const metadata: Metadata = {
  title: "Servicio técnico de iPhone: batería, pantalla y diagnóstico",
  description: "Cambio de batería, cambio de pantalla, problemas de carga y diagnóstico de iPhone. Contanos la falla y coordinamos la revisión.",
  alternates: { canonical: "/servicio-tecnico" },
};

const INFO = [
  ["Cambio de batería", "Hay más de una forma de hacerlo según el modelo y las piezas. Te explicamos cuál corresponde al tuyo y por qué."],
  ["Cambio de pantalla", "Un vidrio roto no siempre implica el mismo arreglo: antes revisamos imagen y táctil."],
  ["Problemas de carga", "Puede ser el pin, la batería, el cable o la placa. Por eso primero lo probamos."],
  ["Diagnóstico", "Si no sabés qué tiene, está bien. Con los síntomas alcanza para empezar."],
];

export default async function ServicePage({ searchParams }: PageProps<"/servicio-tecnico">) {
  const { falla } = await searchParams;
  return (
    <>
      <PageIntro title="Servicio técnico para tu iPhone">
        <p>Contanos qué le pasa. Te orientamos y coordinamos la revisión; el presupuesto lo confirmamos con el equipo en la mano.</p>
      </PageIntro>
      <div className="shell grid gap-12 pb-28 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <div className="self-start rounded-panel bg-mist p-6 sm:p-10">
          <RepairForm preselected={FAULTS.find((f) => f === falla)} saves={env.hasDatabase} />
        </div>
        <aside>
          <Image src={serviceImage} alt="" sizes="(min-width: 1024px) 28rem, 90vw" className="hidden w-full lg:block" />
          <dl className="grid gap-5 lg:mt-8">
            {INFO.map(([term, text]) => (
              <div key={term}>
                <dt className="text-lg font-semibold">{term}</dt>
                <dd className="mt-1 text-soft">{text}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </>
  );
}
