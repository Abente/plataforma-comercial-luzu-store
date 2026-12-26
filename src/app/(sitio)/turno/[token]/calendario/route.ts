import { env } from "@/config/env";
import { APPOINTMENT_REASON_LABEL } from "@/domain/operations";
import { findAppointment } from "@/repositories/public-requests";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Archivo para Google Calendar, Apple o cualquier agenda. Solo con el turno confirmado. */
export async function GET(_: Request, { params }: RouteContext<"/turno/[token]/calendario">) {
  const { token } = await params;
  const turn = env.hasDatabase && /^[0-9a-f]{64}$/.test(token) ? await findAppointment(token) : null;
  if (turn?.status !== "confirmado") return new Response("No disponible", { status: 404 });
  const place = [turn.address, turn.locality].filter((v) => v !== null).join(", ");
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Luzu Store//Turnos//ES", "BEGIN:VEVENT",
    `UID:${turn.reference}@luzu-store`, `DTSTAMP:${stamp(new Date().toISOString())}`, `DTSTART:${stamp(turn.starts)}`, `DTEND:${stamp(turn.ends)}`,
    `SUMMARY:Luzu Store: ${escape(APPOINTMENT_REASON_LABEL[turn.reason].toLowerCase())}`, ...(place ? [`LOCATION:${escape(place)}`] : []),
    `DESCRIPTION:Turno ${turn.reference}`, "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  return new Response(body, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="turno-luzu.ics"`, "Cache-Control": "private, no-store" },
  });
}
