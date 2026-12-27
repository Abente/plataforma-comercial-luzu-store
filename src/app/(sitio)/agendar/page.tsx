import type { Metadata } from "next";
import { BookingForm } from "@/components/forms/booking-form";
import { VisitForm } from "@/components/forms/visit-form";
import { PageIntro } from "@/components/layout/page-intro";
import { env } from "@/config/env";
import { today } from "@/domain/dates";
import { APPOINTMENT_REASON_LABEL, type AppointmentReason } from "@/domain/operations";
import { toSelection } from "@/domain/product";
import { visitDays } from "@/domain/requests";
import { placeOf } from "@/domain/content";
import { getBusiness } from "@/repositories/content";
import { freeSlots } from "@/repositories/public-requests";
import { getPublicProducts } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Agendá tu visita",
  description: "Atención presencial con cita previa. Contanos cuándo podés venir para ver un equipo, entregar el tuyo o traerlo a revisar.",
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
  const place = placeOf(business);
  const reason = Object.keys(APPOINTMENT_REASON_LABEL).find((r) => r === params.motivo) as AppointmentReason | undefined;
  return (
    <>
      <PageIntro title="Agendá tu visita">
        <p>Atendemos en persona{place && ` en ${place}`}, siempre con cita previa: así tenemos tiempo para mostrarte el equipo y responderte todo.</p>
      </PageIntro>
      <div className="shell grid gap-12 pb-28 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <div className="self-start rounded-panel bg-mist p-6 sm:p-10">
          {slots.length > 0 ? (
            <BookingForm slots={slots} available={products.map(toSelection)} preselected={String(params.equipo ?? "")} reason={reason} />
          ) : (
            <VisitForm days={visitDays(today())} business={{ whatsapp: business.whatsapp, instagram: business.instagram }} available={products.map(toSelection)} preselected={String(params.equipo ?? "")} reason={reason} />
          )}
        </div>
        <aside>
          <h2 className="text-heading">Cómo funciona</h2>
          <ol className="mt-4 grid list-decimal gap-3 pl-5 text-soft marker:font-semibold marker:text-leaf">
            <li>{slots.length > 0 ? "Elegís día y horario." : "Elegís día y horario y mandás el pedido por mensaje."} No hace falta registrarse.</li>
            <li>Una persona te confirma el turno.{business.address && <> Te esperamos en {place}.</>}{business.mapsUrl && <> <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="text-luzu underline underline-offset-4">Cómo llegar</a></>}</li>
            <li>Si no podés venir, avisanos: le sirve a otra persona.</li>
          </ol>
          <p className="mt-6 text-soft">El turno no reserva el equipo. Si se vende antes de tu visita, te avisamos.</p>
        </aside>
      </div>
    </>
  );
}
