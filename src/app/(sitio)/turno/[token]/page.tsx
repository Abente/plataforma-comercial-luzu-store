import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelBooking } from "@/components/forms/cancel-booking";
import { PageIntro } from "@/components/layout/page-intro";
import { ButtonLink } from "@/components/ui/button";
import { env } from "@/config/env";
import { dayOf, formatLongDay, formatTime } from "@/domain/dates";
import { formatStorage, getModel } from "@/domain/iphone-models";
import { APPOINTMENT_REASON_LABEL } from "@/domain/operations";
import { findAppointment, type AppointmentView } from "@/repositories/public-requests";

export const metadata: Metadata = { title: "Tu turno", robots: { index: false, follow: false } };

const TITLE: Record<AppointmentView["status"], string> = {
  pendiente: "Recibimos tu pedido de turno", confirmado: "Tu turno está confirmado", cancelado: "Este turno se canceló",
  realizado: "Gracias por venir", ausente: "No pudimos verte ese día",
};

export default async function AppointmentPage({ params }: PageProps<"/turno/[token]">) {
  const { token } = await params;
  const turn = env.hasDatabase && /^[0-9a-f]{64}$/.test(token) ? await findAppointment(token) : null;
  if (!turn) notFound();
  const model = getModel(turn.model_id ?? undefined);
  const upcoming = new Date(turn.starts) > new Date();
  const active = upcoming && (turn.status === "pendiente" || turn.status === "confirmado");
  const rows: [string, string][] = [
    ["Cuándo", `${formatLongDay(dayOf(new Date(turn.starts)))}, ${formatTime(turn.starts)}`],
    ["Motivo", APPOINTMENT_REASON_LABEL[turn.reason]],
    ...(model && turn.storage_gb ? [["Equipo", `${model.name} ${formatStorage(turn.storage_gb)}`] as [string, string]] : []),
    ["Número", turn.reference],
    ...(turn.address ? [["Dirección", [turn.address, turn.locality].filter(Boolean).join(", ")] as [string, string]] : []),
  ];
  return (
    <>
      <PageIntro title={TITLE[turn.status]}>
        {turn.status === "pendiente" && <p>Falta que una persona lo confirme. Guardá esta página: acá vas a ver la confirmación y la dirección.</p>}
        {turn.status === "confirmado" && !turn.address && <p>La dirección te la pasamos por mensaje.</p>}
      </PageIntro>
      <div className="shell max-w-3xl! pb-28">
        <dl className="border-t border-line">
          {rows.map(([term, value]) => (
            <div key={term} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-4">
              <dt className="text-soft">{term}</dt>
              <dd className="font-medium first-letter:uppercase">{value}</dd>
            </div>
          ))}
        </dl>
        {turn.sku && active && <p className="mt-4 text-soft">El turno no reserva el equipo. Si se vende antes, te avisamos.</p>}
        <div className="mt-8 flex flex-wrap gap-3">
          {turn.status === "confirmado" && active && <a href={`/turno/${token}/calendario`} className="inline-flex min-h-12 items-center rounded-full bg-luzu px-6 font-medium text-white hover:bg-leaf">Agregar a mi calendario</a>}
          {turn.maps_url && <ButtonLink href={turn.maps_url} target="_blank" rel="noopener noreferrer" variant="secondary">Cómo llegar</ButtonLink>}
          {active ? <CancelBooking token={token} /> : <ButtonLink href="/agendar" variant="secondary">Pedir otro turno</ButtonLink>}
        </div>
      </div>
    </>
  );
}
