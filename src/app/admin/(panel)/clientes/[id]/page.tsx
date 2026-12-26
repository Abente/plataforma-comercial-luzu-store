import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/panel/action-form";
import { Area, Block, Check, deviceName, Field, Money, PanelTitle, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { dayOf, formatDateTime, formatDay, formatTime } from "@/domain/dates";
import { APPOINTMENT_REASON_LABEL, APPOINTMENT_STATUS_LABEL, CONSENT_LABEL, INTERACTION_LABEL, labelOf, LEAD_STATUS_LABEL, REPAIR_STATUS_LABEL, whatsappNumber } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { QUOTE_STATUS_LABEL } from "@/domain/quote";
import type { RepairRequest, TradeInRequest } from "@/domain/requests";
import { getLead, type RequestRow } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { repairMessage, tradeInMessage } from "@/services/messages";
import { isUuid } from "@/services/params";
import { addAppointment, addConsent, addInteraction, eraseLead, quoteRequest } from "../../../actions";
import { LeadForm } from "../lead-form";

export const metadata = { title: "Cliente" };

/** Las respuestas guardadas se leen igual que el mensaje que habría llegado por chat. */
function answersText(r: RequestRow): string {
  const data = { ...r.answers, name: r.name ?? "" };
  try {
    const text = r.kind === "canje" ? tradeInMessage(data as unknown as TradeInRequest, r.reference) : repairMessage(data as unknown as RepairRequest, r.reference);
    return text.split("\n").slice(2).join("\n").replace(/\n+Ref:[^]*$/, "");
  } catch {
    return JSON.stringify(r.answers, null, 1);
  }
}

export default async function LeadPage({ params }: PageProps<"/admin/clientes/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const d = await panel(async (tx, user) => {
    const found = await getLead(tx, id);
    return found && { ...found, admin: user.role === "admin" };
  });
  if (!d) notFound();
  const { lead } = d;
  const whatsapp = whatsappNumber(lead.phone);
  const optedOut = d.consents[0]?.kind === "baja";
  const link = "inline-flex min-h-11 items-center font-medium text-luzu underline underline-offset-4";
  return (
    <>
      <PanelTitle action={<div className="flex flex-wrap gap-3"><ButtonLink href={`/admin/reparaciones/nueva?cliente=${id}`} variant="secondary">Nueva reparación</ButtonLink><ButtonLink href={`/admin/encargos/nuevo?cliente=${id}`} variant="secondary">Nuevo encargo</ButtonLink><ButtonLink href={`/admin/ventas/nueva?cliente=${id}`}>Registrar venta</ButtonLink></div>}>{lead.name ?? "Sin nombre"}</PanelTitle>
      <div className="-mt-3 mb-7 flex flex-wrap items-center gap-x-5 gap-y-1">
        <Tag tone={lead.status === "venta-confirmada" ? "good" : "neutral"}>{LEAD_STATUS_LABEL[lead.status]}</Tag>
        {lead.instagram_username ? <a href={`https://ig.me/m/${lead.instagram_username}`} target="_blank" rel="noopener noreferrer" className={link}>@{lead.instagram_username}</a> : <span className="text-soft">Instagram no disponible</span>}
        {whatsapp ? <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp {lead.phone}</a> : <span className="text-soft">{lead.phone ?? "Sin celular"}</span>}
        {optedOut && <Tag tone="alert">Pidió la baja: no hacer seguimientos</Tag>}
      </div>
      <p className="mb-7 text-sm text-soft">
        Entró el {formatDateTime(lead.created_at)} por {lead.source}{lead.campaign && ` (campaña ${lead.campaign})`}. Última interacción: {formatDateTime(lead.last_interaction_at)}.
        {lead.model_id && ` Consultó por ${deviceName(lead.model_id, lead.storage_gb)} (${lead.sku}).`} {lead.conversation_started_at ? `Conversación iniciada el ${formatDay(dayOf(lead.conversation_started_at))}.` : "Todavía no hay una conversación registrada."}
      </p>

      {d.requests.length > 0 && (
        <Block title="Solicitudes">
          <ul className="grid gap-4">
            {d.requests.map((r) => (
              <li key={r.id} className="rounded-control border border-line p-4 sm:p-5">
                <p className="flex flex-wrap items-center gap-3 font-medium">{r.kind === "canje" ? "Plan canje" : "Servicio técnico"} {r.reference}{r.kind === "canje" && <Tag tone={r.quote_status === "pendiente" ? "alert" : "good"}>{QUOTE_STATUS_LABEL[r.quote_status]}{r.quote_usd && `: ${formatUsd(r.quote_usd)}`}</Tag>}</p>
                <p className="text-sm text-soft">{formatDateTime(r.created_at)}</p>
                <p className="mt-3 whitespace-pre-line">{answersText(r)}</p>
                {r.kind === "canje" ? (
                  <>
                    {r.sku && r.price_usd && <p className="mt-3">Quiere el {r.sku} ({formatUsd(r.price_usd)}).{r.quote_usd && ` Diferencia: ${formatUsd(r.price_usd - r.quote_usd)}.`}</p>}
                    <ActionForm action={quoteRequest} submit="Guardar cotización" variant="secondary" className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4">
                      <input type="hidden" name="id" value={r.id} />
                      <Select label="Tipo" name="quote_status" defaultValue={r.quote_status} options={QUOTE_STATUS_LABEL} />
                      <Money label="Valor de toma" name="quote_usd" defaultValue={r.quote_usd ?? ""} />
                      <div className="col-span-2"><Check label="Revisé el equipo en persona (obligatorio para la definitiva)" name="inspected" /></div>
                    </ActionForm>
                  </>
                ) : <ButtonLink href={`/admin/reparaciones/nueva?cliente=${id}&solicitud=${r.id}`} variant="secondary" className="mt-4">Abrir orden de reparación</ButtonLink>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title="Conversación y notas">
        <ActionForm action={addInteraction} submit="Registrar" reset className="mb-5 grid gap-4 sm:grid-cols-[12rem_1fr]">
          <input type="hidden" name="lead_id" value={id} />
          <Select label="Tipo" name="kind" options={INTERACTION_LABEL} />
          <Area label="Qué pasó" name="body" required maxLength={1000} rows={2} />
          <div className="col-span-full"><Check label="Ya le respondí" name="answered" defaultChecked /></div>
        </ActionForm>
        <Rows empty="Sin registros todavía.">{d.interactions.map((i) => <Row key={i.id} title={labelOf(INTERACTION_LABEL, i.kind)} detail={<><p className="whitespace-pre-line text-base text-ink">{i.body}</p>{formatDateTime(i.created_at)}{i.author && `, ${i.author}`}</>} />)}</Rows>
      </Block>

      <Block title="Visitas">
        <Rows empty="Sin visitas.">{d.appointments.map((a) => <Row key={a.id} title={`${formatDay(dayOf(a.starts))}, ${formatTime(a.starts)}`} tag={<Tag>{APPOINTMENT_STATUS_LABEL[a.status]}</Tag>} detail={APPOINTMENT_REASON_LABEL[a.reason]} />)}</Rows>
        <ActionForm action={addAppointment} submit="Coordinar visita" variant="secondary" reset className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
          <input type="hidden" name="lead_id" value={id} />
          <Select label="Motivo" name="reason" options={APPOINTMENT_REASON_LABEL} className="max-lg:col-span-2" />
          <Field label="Fecha" name="day" type="date" required /><Field label="Hora" name="time" type="time" required />
        </ActionForm>
      </Block>

      {d.repairs.length > 0 && <Block title="Reparaciones"><Rows empty="">{d.repairs.map((o) => <Row key={o.id} href={`/admin/reparaciones/${o.id}`} title={`${o.other_model ?? deviceName(o.model_id)}, ${o.reference}`} tag={<Tag>{REPAIR_STATUS_LABEL[o.status]}</Tag>} />)}</Rows></Block>}
      {d.sales.length > 0 && <Block title="Compras"><Rows empty="">{d.sales.map((s) => <Row key={s.id} title={s.reference} detail={formatDay(s.sold_on)} side={formatUsd(s.price_usd)} />)}</Rows></Block>}
      <Block title="Datos y seguimiento"><LeadForm lead={lead} /></Block>

      <Block title="Permisos para escribirle">
        <Rows empty="No hay permisos registrados. Podés responder lo que consultó; para recordatorios u ofertas necesitás su OK.">{d.consents.map((c, i) => <Row key={i} title={labelOf(CONSENT_LABEL, c.kind)} detail={`${formatDateTime(c.created_at)}. ${c.evidence}`} />)}</Rows>
        <ActionForm action={addConsent} submit="Registrar permiso" variant="secondary" reset className="mt-5 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="lead_id" value={id} /><Select label="Qué dijo" name="kind" options={CONSENT_LABEL} /><Field label="Dónde quedó registrado" name="evidence" required maxLength={200} placeholder="Chat de WhatsApp del…" />
        </ActionForm>
      </Block>
      {d.admin && <Block title="Eliminar sus datos"><p className="mb-4 max-w-2xl text-soft">Para cuando el cliente lo pide. Borra nombre, contactos, solicitudes, notas y turnos. Las ventas quedan, sin nombre. <Link href="/privacidad" className="underline underline-offset-4">Ver política</Link></p><ActionForm action={eraseLead} submit="Eliminar datos personales" variant="secondary" confirm="¿Eliminar los datos de este cliente? No se puede deshacer."><input type="hidden" name="id" value={id} /></ActionForm></Block>}
    </>
  );
}
