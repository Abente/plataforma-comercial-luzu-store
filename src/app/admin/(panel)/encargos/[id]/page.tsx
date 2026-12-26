import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/panel/action-form";
import { Block, Check, deviceName, Field, Money, PanelTitle, Person, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDateTime, formatDay, formatTime, today } from "@/domain/dates";
import { CLOSED_ORDER, CURRENCY_LABEL, nextStatuses, ORDER_STATUS_LABEL, type OrderStatus } from "@/domain/orders";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { getOrder } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { isUuid } from "@/services/params";
import { advanceOrder } from "../../../supply-actions";

export const metadata = { title: "Encargo" };
const SETBACK: OrderStatus[] = ["incidencia", "cancelado", "devolucion-pendiente", "devolucion-realizada"];

export default async function OrderPage({ params }: PageProps<"/admin/encargos/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const d = await panel(async (tx, user) => { const found = await getOrder(tx, id); return found && { ...found, admin: user.role === "admin" }; });
  if (!d) notFound();
  const { order: o } = d;
  const next = nextStatuses(o);
  const steps = next.filter((s) => !SETBACK.includes(s) && s !== "sena-acreditada");
  const setbacks = next.filter((s) => SETBACK.includes(s));
  return (
    <>
      <PanelTitle action={o.status === "listo-para-retirar" && <ButtonLink href={`/admin/ventas/nueva?equipo=${o.unit_id}&cliente=${o.lead_id}`}>Registrar entrega y venta</ButtonLink>}>{deviceName(o.model_id, o.storage_gb)}</PanelTitle>
      <p className="-mt-3 mb-6 flex flex-wrap items-center gap-2 text-soft"><Tag tone={CLOSED_ORDER.includes(o.status) ? "neutral" : "good"}>{ORDER_STATUS_LABEL[o.status]}</Tag>{o.reference}. {[o.color, CONDITION_LABEL[o.condition], o.battery_pct && `batería ${o.battery_pct}%`].filter(Boolean).join(", ")}</p>
      <Block title="Resumen">
        <Rows empty="">
          {[
            <Row key="c" href={`/admin/clientes/${o.lead_id}`} title={<Person name={o.name} instagram={o.instagram_username} />} detail={o.phone ?? "Sin celular"} />,
            <Row key="p" title="Precio acordado" side={<strong>{formatUsd(o.price_usd)}</strong>} />,
            <Row key="s" title="Seña" detail={o.deposit_credited_at ? `Acreditada el ${formatDateTime(o.deposit_credited_at)}. ${o.deposit_evidence}` : "Sin acreditar"} side={o.deposit_usd !== null ? <>{formatUsd(o.deposit_usd)}{o.deposit_currency !== "USD" && <span className="block text-sm text-soft">{o.deposit_currency} {o.deposit_amount!.toLocaleString("es-AR")}</span>}</> : "—"} />,
            <Row key="r" title="Saldo pendiente" detail="La seña es parte del precio: no se cuenta como otra venta." side={<strong>{o.status === "entregado" ? formatUsd(0) : formatUsd(o.price_usd - (o.deposit_usd ?? 0))}</strong>} />,
            <Row key="e" title="Entrega" detail={o.delivered_on ? undefined : "Es una estimación, no un compromiso."} side={o.delivered_on ? `Entregado el ${formatDay(o.delivered_on)}` : o.estimated_on ? formatDay(o.estimated_on) : "Sin fecha"} />,
            ...(d.admin ? [<Row key="i" title={`Interno: ${o.supplier}`} detail="Costo confirmado al tomar el pedido. No cambia con listas nuevas." side={<>{formatUsd(o.cost_usd!)}<span className="block text-sm text-soft">Diferencia {formatUsd(o.price_usd - o.cost_usd!)}</span></>} />] : []),
          ]}
        </Rows>
        {o.unit_id && <p className="mt-3"><Link href={`/admin/inventario/${o.unit_id}`} className="text-luzu underline underline-offset-4">Ver la unidad recibida</Link></p>}
      </Block>
      {next.length > 0 && (
        <Block title="Próximo paso">
          {o.status === "solicitud" || o.status === "verificando" ? <p className="mb-4 max-w-2xl text-soft">Primero confirmá con el proveedor. Recién después se puede pedir la seña.</p> : null}
          {next.includes("sena-acreditada") && (
            <ActionForm action={advanceOrder} submit="Registrar seña acreditada" className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-3">
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="sena-acreditada" />
              <Field label="Importe recibido" name="amount" type="number" inputMode="decimal" min={0} step="0.01" required /><Select label="Moneda" name="currency" options={CURRENCY_LABEL} />
              <Money label="Equivale a" name="usd" hint="Obligatorio si fue en pesos." className="max-sm:col-span-2" />
              <Field label="Día en que se acreditó" name="credited_day" type="date" defaultValue={today()} max={today()} required /><Field label="Hora" name="credited_time" type="time" defaultValue={formatTime(new Date())} required />
              <Field label="Cómo lo verificaste" name="evidence" minLength={3} maxLength={300} required placeholder="La vi en la cuenta, operación…" className="max-sm:col-span-2" />
              <Field label="Entrega estimada" name="estimated_on" type="date" min={today()} hint="Vacío: se calcula con tu horario de corte." className="max-sm:col-span-2" />
              <div className="col-span-full"><Check label="La plata está acreditada. No alcanza con que el cliente mande el comprobante." name="verified" required /></div>
            </ActionForm>
          )}
          <div className="flex flex-wrap gap-3">{steps.map((s, n) => <ActionForm key={s} action={advanceOrder} submit={ORDER_STATUS_LABEL[s]} variant={n === 0 ? "primary" : "secondary"} className="grid"><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={s} /></ActionForm>)}</div>
          {o.status === "listo-para-retirar" && <p className="max-w-2xl text-soft">La entrega se registra cargando la venta, con el pago completo acreditado.</p>}
          {setbacks.length > 0 && (
            <details className="mt-6"><summary className="flex min-h-11 w-fit cursor-pointer items-center font-medium text-luzu underline underline-offset-4">Hubo un problema</summary>
              <ActionForm action={advanceOrder} submit="Guardar" variant="secondary" className="mt-3 grid max-w-3xl gap-4 sm:grid-cols-2"><input type="hidden" name="id" value={id} /><Select label="Qué pasó" name="status" options={Object.fromEntries(setbacks.map((s) => [s, ORDER_STATUS_LABEL[s]]))} /><Field label="Detalle" name="note" maxLength={300} hint={o.deposit_usd !== null ? "Anotá qué se acordó con la seña." : undefined} /></ActionForm>
            </details>
          )}
        </Block>
      )}
      <Block title="Historial"><Rows empty="">{d.history.map((h) => <Row key={h.id} title={ORDER_STATUS_LABEL[h.status]} detail={[formatDateTime(h.at), h.author, h.note].filter(Boolean).join(". ")} />)}</Rows></Block>
    </>
  );
}
