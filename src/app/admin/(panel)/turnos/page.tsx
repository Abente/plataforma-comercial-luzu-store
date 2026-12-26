import { ActionForm } from "@/components/panel/action-form";
import { CopyLink } from "@/components/panel/copy-link";
import { Block, Check, deviceName, Field, PanelTitle, Person, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { dayOf, formatDay, formatTime, today } from "@/domain/dates";
import { APPOINTMENT_REASON_LABEL, APPOINTMENT_STATUS_LABEL, whatsappNumber } from "@/domain/operations";
import { bookingSettings, closedAppointments, openAppointments, type AppointmentRow } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { addAvailability, addBlockedDay, removeRow, saveBooking, setAppointment } from "../../actions";

export const metadata = { title: "Turnos" };
const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function Move({ id, status, label, main }: { id: string; status: string; label: string; main?: boolean }) {
  return <ActionForm action={setAppointment} submit={label} variant={main ? "primary" : "secondary"} compact><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /></ActionForm>;
}

function Visit({ a, now }: { a: AppointmentRow; now: string }) {
  const arrived = dayOf(a.starts) <= now;
  const whatsapp = whatsappNumber(a.phone);
  return (
    <Row title={<Person name={a.name} instagram={a.instagram_username} />} tag={<Tag tone={a.status === "pendiente" ? "alert" : "good"}>{APPOINTMENT_STATUS_LABEL[a.status]}</Tag>}
      detail={<>
        {APPOINTMENT_REASON_LABEL[a.reason]}{a.sku && `: ${deviceName(a.model_id, a.storage_gb)} (${a.sku})`}. {a.phone}
        {a.sku && a.product_status !== "disponible" && <p className="font-medium text-error">Ese equipo ya no está disponible: avisale antes de que venga.</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {a.status === "pendiente" && <Move id={a.id} status="confirmado" label="Confirmar" main />}
          {a.status === "confirmado" && arrived && <><Move id={a.id} status="realizado" label="Vino" main /><Move id={a.id} status="ausente" label="No vino" /></>}
          <Move id={a.id} status="cancelado" label="Cancelar" />
          <CopyLink path={`/turno/${a.token}`} label="Copiar enlace del turno" />
          {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-luzu underline underline-offset-4">WhatsApp</a>}
        </div>
      </>}
      side={<><strong>{formatTime(a.starts)}</strong><br />{formatDay(dayOf(a.starts))}</>} />
  );
}

export default async function AppointmentsPage() {
  const d = await panel(async (tx, user) => ({ admin: user.role === "admin", open: await openAppointments(tx), closed: await closedAppointments(tx), booking: await bookingSettings(tx) }));
  const now = today();
  const { settings: s, availability, blocked } = d.booking;
  return (
    <>
      <PanelTitle>Turnos</PanelTitle>
      <p className="mb-6 max-w-2xl text-soft">El cliente ve la dirección recién cuando confirmás. La web no le avisa sola: mandale el enlace del turno.</p>
      <Rows empty="No hay turnos por atender.">{d.open.map((a) => <Visit key={a.id} a={a} now={now} />)}</Rows>
      {d.closed.length > 0 && <details className="mt-6"><summary className="cursor-pointer py-2 font-medium">Últimos turnos cerrados</summary><Rows empty="">{d.closed.map((a) => <Row key={a.id} href={`/admin/clientes/${a.lead_id}`} title={<Person name={a.name} instagram={a.instagram_username} />} tag={<Tag>{APPOINTMENT_STATUS_LABEL[a.status]}</Tag>} detail={APPOINTMENT_REASON_LABEL[a.reason]} side={formatDay(dayOf(a.starts))} />)}</Rows></details>}
      {d.admin && (
        <div className="mt-12">
          <Block title="Reserva desde la web">
            <ActionForm action={saveBooking} submit="Guardar" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <div className="col-span-full"><Check label="Permitir que pidan turno en la web" name="booking_enabled" defaultChecked={s.booking_enabled} /></div>
              <Select label="Duración" name="slot_minutes" defaultValue={s.slot_minutes} options={{ 15: "15 minutos", 20: "20 minutos", 30: "30 minutos", 45: "45 minutos", 60: "1 hora", 90: "1 hora y media" }} />
              <Field label="Anticipación mínima (horas)" name="notice_hours" type="number" min={0} max={72} defaultValue={s.notice_hours} required />
              <Field label="Hasta cuántos días adelante" name="horizon_days" type="number" min={1} max={60} defaultValue={s.horizon_days} required />
            </ActionForm>
          </Block>
          <Block title="Días y horarios de atención">
            <Rows empty="Sin horarios cargados: la web no ofrece turnos.">{availability.map((a) => <Row key={a.id} title={WEEKDAYS[a.weekday]} detail={`${a.starts} a ${a.ends}`} side={<Remove what="horario" id={a.id} />} />)}</Rows>
            <ActionForm action={addAvailability} submit="Agregar horario" variant="secondary" reset className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
              <Select label="Día" name="weekday" className="max-lg:col-span-2">{[1, 2, 3, 4, 5, 6, 0].map((i) => <option key={i} value={i}>{WEEKDAYS[i]}</option>)}</Select>
              <Field label="Desde" name="starts" type="time" required /><Field label="Hasta" name="ends" type="time" required />
            </ActionForm>
          </Block>
          <Block title="Días bloqueados">
            <Rows empty="Ninguno.">{blocked.map((b) => <Row key={b.day} title={formatDay(b.day)} detail={b.note} side={<Remove what="dia" id={b.day} />} />)}</Rows>
            <ActionForm action={addBlockedDay} submit="Bloquear día" variant="secondary" reset className="mt-5 grid grid-cols-2 gap-4"><Field label="Día" name="day" type="date" min={now} required /><Field label="Motivo" name="note" maxLength={120} /></ActionForm>
          </Block>
        </div>
      )}
    </>
  );
}
const Remove = ({ what, id }: { what: string; id: string | number }) => <ActionForm action={removeRow} submit="Quitar" variant="ghost" compact><input type="hidden" name="what" value={what} /><input type="hidden" name="id" value={id} /></ActionForm>;
