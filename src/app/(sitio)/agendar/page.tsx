import type { Metadata } from "next";
import { ContactLink } from "@/components/commerce/contact-link";
import { BookingForm } from "@/components/forms/booking-form";
import { PageIntro } from "@/components/layout/page-intro";
import { buttonClass } from "@/components/ui/button";
import { env } from "@/config/env";
import { APPOINTMENT_REASON_LABEL, type AppointmentReason } from "@/domain/operations";
import { toSelection } from "@/domain/product";
import { getBusiness } from "@/repositories/content";
import { freeSlots } from "@/repositories/public-requests";
import { getPublicProducts } from "@/services/catalog";
import { buildContact } from "@/services/contact";

export const metadata: Metadata = {
  title: "Agendá tu visita",
  description: "Atención presencial con cita previa. Elegí día y horario para ver un equipo, entregar el tuyo o traerlo a revisar.",
  alternates: { canonical: "/agendar" },
};

async function loadSlots(): Promise<string[]> {
  if (!env.hasDatabase) return [];
  try {
    return await freeSlots();
  } catch (error) {
    console.error("[agenda] base no disponible", error);
    return [];
  }
}

export default async function BookingPage({ searchParams }: PageProps<"/agendar">) {
  const params = await searchParams;
  const [slots, products, business] = await Promise.all([loadSlots(), getPublicProducts(), getBusiness()]);
  const place = business.area ? ` en ${business.area}` : "";
  const reason = Object.keys(APPOINTMENT_REASON_LABEL).find((r) => r === params.motivo) as AppointmentReason | undefined;
  return (
    <>
      <PageIntro title="Agendá tu visita">
        <p>Atendemos en persona{place}, siempre con cita previa: así tenemos tiempo para mostrarte el equipo y responderte todo.</p>
      </PageIntro>
      <div className="shell grid gap-12 pb-28 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <div className="self-start rounded-panel bg-mist p-6 sm:p-10">
          {slots.length > 0 ? (
            <BookingForm slots={slots} available={products.map(toSelection)} preselected={String(params.equipo ?? "")} reason={reason} />
          ) : (
            <>
              <h2 className="text-heading">Lo coordinamos por mensaje</h2>
              <p className="mt-3 max-w-lg text-soft">Ahora no hay turnos para reservar desde la web. Escribinos qué necesitás y acordamos día y horario.</p>
              <ContactLink contact={buildContact(business, "Hola Luzu! Quiero coordinar una visita.\n\nRef: web-agenda")} className={buttonClass("primary", "mt-6")}>Coordinar una visita</ContactLink>
            </>
          )}
        </div>
        <aside>
          <h2 className="text-heading">Cómo funciona</h2>
          <ol className="mt-4 grid list-decimal gap-3 pl-5 text-soft marker:font-semibold marker:text-leaf">
            <li>Pedís el turno. No hace falta registrarse.</li>
            <li>Una persona lo confirma. Con la confirmación te pasamos la dirección exacta.</li>
            <li>Si no podés venir, avisanos: le sirve a otra persona.</li>
          </ol>
          <p className="mt-6 text-soft">El turno no reserva el equipo. Si se vende antes de tu visita, te avisamos.</p>
        </aside>
      </div>
    </>
  );
}
