import type { Metadata } from "next";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink } from "@/components/ui/button";
import { getBusiness } from "@/repositories/content";

export const metadata: Metadata = {
  title: "Quiénes somos",
  description: "Un negocio argentino especializado en iPhone: venta de equipos nuevos y usados, plan canje, accesorios y servicio técnico.",
  alternates: { canonical: "/nosotros" },
};

const HOW = [
  ["Decimos cómo está cada equipo", "Batería, detalles estéticos y reparaciones van en la ficha. Si algo no se puede confirmar, lo decimos."],
  ["Primero escuchamos", "Preguntamos para qué lo querés y cuánto querés gastar. A veces el que te conviene no es el más caro."],
  ["Vendemos y reparamos", "El servicio técnico y la venta trabajan sobre lo mismo: equipos Apple."],
  ["Nos ves en persona", "La atención presencial es con cita, así tenemos tiempo para mostrarte el equipo y responder todo."],
];

export default async function AboutPage() {
  const { instagram, area } = await getBusiness();
  return (
    <>
      <PageIntro title="Especialistas en iPhone, de la compra a la reparación">
        <p>Luzu Store es un negocio argentino especializado en productos Apple. {area && ` Estamos en ${area}.`} Vendemos equipos nuevos y usados y accesorios, tomamos el tuyo como parte de pago y hacemos servicio técnico.</p>
      </PageIntro>
      <div className="shell pb-28">
        <dl className="grid gap-x-16 gap-y-10 border-t border-line pt-12 sm:grid-cols-2">
          {HOW.map(([term, text]) => (
            <div key={term}>
              <dt className="text-heading font-medium">{term}</dt>
              <dd className="mt-2 max-w-md text-soft">{text}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-14 flex flex-wrap gap-3">
          <ButtonLink href="/contacto">Coordinar una visita</ButtonLink>
          <ButtonLink href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noopener noreferrer" variant="secondary">Ver nuestro Instagram</ButtonLink>
        </div>
      </div>
    </>
  );
}
