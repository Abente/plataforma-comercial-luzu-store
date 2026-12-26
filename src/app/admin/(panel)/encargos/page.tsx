import { deviceName, FilterBar, PanelTitle, Person, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDay, today } from "@/domain/dates";
import { ORDER_STATUS_LABEL } from "@/domain/orders";
import { formatUsd } from "@/domain/product";
import { listOrders } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { one } from "@/services/params";

export const metadata = { title: "Encargos" };
const GROUPS = { recibir: "Pendientes de recibir", entregas: "Entregas de hoy y mañana", saldo: "Con saldo por cobrar", cerrados: "Cerrados" };

export default async function OrdersPage({ searchParams }: PageProps<"/admin/encargos">) {
  const value = one((await searchParams).ver);
  const filter = value && Object.hasOwn(GROUPS, value) ? { group: value } : value && Object.hasOwn(ORDER_STATUS_LABEL, value) ? { status: value } : {};
  const orders = await panel((tx) => listOrders(tx, { ...filter, today: today() }));
  return (
    <>
      <PanelTitle action={<ButtonLink href="/admin/encargos/nuevo">Nuevo encargo</ButtonLink>}>Encargos</PanelTitle>
      <FilterBar action="/admin/encargos"><Select label="Ver" name="ver" defaultValue={value ?? ""} empty="Todos los abiertos" options={{ ...GROUPS, ...ORDER_STATUS_LABEL }} className="col-span-2" /></FilterBar>
      <Rows empty="No hay encargos en esta vista.">
        {orders.map((o) => (
          <Row key={o.id} href={`/admin/encargos/${o.id}`} title={deviceName(o.model_id, o.storage_gb)} tag={<Tag tone={["incidencia", "devolucion-pendiente"].includes(o.status) ? "alert" : o.status === "listo-para-retirar" ? "good" : "neutral"}>{ORDER_STATUS_LABEL[o.status]}</Tag>}
            detail={<><Person name={o.name} instagram={o.instagram_username} /><br />{o.reference}{o.estimated_on && `. Entrega estimada: ${formatDay(o.estimated_on)}`}</>}
            side={<>{formatUsd(o.price_usd)}{o.deposit_usd !== null && <span className="block text-sm text-soft">Saldo {formatUsd(o.price_usd - o.deposit_usd)}</span>}</>} />
        ))}
      </Rows>
    </>
  );
}
