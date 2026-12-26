import { deviceName, FilterBar, PanelTitle, Person, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { dayOf, formatDay, isDay } from "@/domain/dates";
import { REPAIR_STATUS_LABEL, SERVICE_LABEL, VARIANT_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { listRepairs } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { one, rangeOf } from "@/services/params";

export const metadata = { title: "Reparaciones" };

export default async function RepairsPage({ searchParams }: PageProps<"/admin/reparaciones">) {
  const p = await searchParams;
  const delivered = isDay(p.desde) && isDay(p.hasta) ? rangeOf(p.desde, p.hasta) : undefined;
  const status = one(p.estado);
  const orders = await panel((tx) => listRepairs(tx, { delivered, status }));
  return (
    <>
      <PanelTitle action={<ButtonLink href="/admin/reparaciones/nueva">Nueva orden</ButtonLink>}>Reparaciones</PanelTitle>
      <FilterBar action="/admin/reparaciones"><Select label="Estado" name="estado" defaultValue={status ?? ""} empty="Abiertas" options={REPAIR_STATUS_LABEL} /></FilterBar>
      <p role="status" className="mb-3 text-soft">{orders.length} {orders.length === 1 ? "orden" : "órdenes"}{delivered && ` entregadas entre el ${formatDay(delivered.from)} y el ${formatDay(delivered.to)}`}</p>
      <Rows empty="No hay órdenes con ese filtro.">
        {orders.map((o) => <Row key={o.id} href={`/admin/reparaciones/${o.id}`} title={o.other_model ?? deviceName(o.model_id)} tag={<Tag tone={o.status === "listo-para-retirar" ? "good" : "neutral"}>{REPAIR_STATUS_LABEL[o.status]}</Tag>}
          detail={<>{SERVICE_LABEL[o.service]}{o.variant && `, ${VARIANT_LABEL[o.variant].toLowerCase()}`}. {o.reference}<br /><Person name={o.name} instagram={o.instagram_username} /></>}
          side={<>{o.price_usd !== null ? formatUsd(o.price_usd) : "Sin presupuesto"}<span className="block text-sm text-soft">{formatDay(dayOf(o.created_at))}</span></>} />)}
      </Rows>
    </>
  );
}
