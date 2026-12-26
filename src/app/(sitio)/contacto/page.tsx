import type { Metadata } from "next";
import { ContactLink } from "@/components/commerce/contact-link";
import { PageIntro } from "@/components/layout/page-intro";
import { buttonClass } from "@/components/ui/button";
import { getBusiness } from "@/repositories/content";
import { buildContact } from "@/services/contact";
import { generalMessage } from "@/services/messages";

export const metadata: Metadata = {
  title: "Contacto",
  description: "Escribinos para consultar por un equipo, cotizar tu iPhone o coordinar una visita con cita previa.",
  alternates: { canonical: "/contacto" },
};

export default async function ContactPage() {
  const business = await getBusiness();
  const contact = buildContact(business, generalMessage("contacto"));
  return (
    <>
      <PageIntro title="Hablemos">
        <p>Contanos qué necesitás y te responde una persona. La atención presencial es con cita previa: la coordinamos por mensaje.</p>
      </PageIntro>
      <div className="shell grid gap-12 pb-28 sm:grid-cols-2 lg:grid-cols-3">
        <section>
          <h2 className="text-heading">Mensajes</h2>
          <div className="mt-5 flex flex-col items-start gap-3">
            <ContactLink contact={contact} className={buttonClass("primary")}>
              {contact.channel === "whatsapp" ? "Escribir por WhatsApp" : "Escribir por Instagram"}
            </ContactLink>
            <a href={`https://www.instagram.com/${business.instagram}/`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">
              @{business.instagram} en Instagram
            </a>
          </div>
        </section>
        <section>
          <h2 className="text-heading">Dónde estamos</h2>
          <p className="mt-5 text-soft">
            {business.address ? `${business.address}${business.locality ? `, ${business.locality}` : ""}` : `${business.area ? `${business.area}. ` : ""}Te pasamos la dirección al coordinar tu visita.`}
          </p>
          {business.mapsUrl && (
            <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">Cómo llegar</a>
          )}
        </section>
        <section>
          <h2 className="text-heading">Horarios</h2>
          <div className="mt-5 text-soft">
            {business.hours ? business.hours.map((h) => <p key={h.days}>{h.days}: {h.time}</p>) : <p>Los coordinamos con vos por mensaje.</p>}
          </div>
        </section>
      </div>
    </>
  );
}
