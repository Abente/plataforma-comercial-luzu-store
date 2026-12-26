import Link from "next/link";
import { Block, deviceName, Row, Rows, Tag } from "@/components/panel/ui";
import { dayOf, formatDateTime } from "@/domain/dates";
import { formatDelta, relative } from "@/domain/metrics";
import { formatUsd } from "@/domain/product";
import type { SupplyFlow, SupplyNow } from "@/repositories/supply";

/** Stock propio, ofertas y encargos por separado: una oferta no es capital y una seña no es una venta. */
export function SupplyBlock({ now: n, current: c, previous: p, opportunities }: { now: SupplyNow; current: SupplyFlow; previous: SupplyFlow; opportunities: number }) {
  const state: [string, string | number, string][] = [
    ["Unidades propias", n.units, "/admin/inventario?origen=capital"], ["Valor del stock propio", formatUsd(n.capital), "/admin/inventario?origen=capital"], ["Ofertas vigentes", n.offers, "/admin/listas/ofertas"],
    ["Publicados por encargo", n.published, "/admin/listas/ofertas?ver=publicadas"], ["Oportunidades sin publicar", opportunities, "/admin/listas/ofertas?ver=oportunidades"], ["Vencidas o sin confirmar", n.toConfirm, "/admin/listas/ofertas?ver=confirmar"],
    ["Pendientes de seña", n.pendingDeposit, "/admin/encargos?ver=pendiente-sena"], ["Con seña, sin pedir", n.credited, "/admin/encargos?ver=sena-acreditada"], ["Pendientes de recibir", n.toReceive, "/admin/encargos?ver=recibir"],
    ["Entregas para hoy o atrasadas", n.dueToday, "/admin/encargos?ver=entregas"], ["Entregas para mañana", n.dueTomorrow, "/admin/encargos?ver=entregas"], ["Saldos por cobrar", formatUsd(n.balance), "/admin/encargos?ver=saldo"],
  ];
  const flow: [string, number, number, string?][] = [
    ["Ventas de stock propio", c.ownSales, p.ownSales, formatUsd(c.ownRevenue)], ["Ventas por encargo", c.orderSales, p.orderSales, formatUsd(c.orderRevenue)], ["Encargos tomados", c.orders, p.orders], ["Señas acreditadas", c.deposits, p.deposits, formatUsd(c.depositsUsd)],
  ];
  return (
    <Block title="Stock, proveedores y encargos">
      <ul className="grid grid-cols-2 overflow-hidden rounded-control border border-line sm:grid-cols-3 lg:grid-cols-4">
        {state.map(([label, value, href]) => <li key={label} data-supply={label} className="-mb-px -mr-px border-b border-r border-line"><Link href={href} className="block h-full p-4 hover:bg-mist"><span className="block text-sm text-soft">{label}</span><span className="mt-1 block text-xl font-semibold tabular-nums">{value}</span></Link></li>)}
      </ul>
      <h3 className="mb-2 mt-7 font-semibold">En el período elegido</h3>
      <Rows empty="">{flow.map(([label, value, before, detail]) => <Row key={label} title={label} detail={detail} side={<><strong>{value}</strong><span className="block text-sm text-soft">{formatDelta(relative(value, before))}</span></>} />)}</Rows>
      <div className="mt-7 grid gap-x-12 gap-y-7 lg:grid-cols-3">
        <div><h3 className="mb-2 font-semibold">Última lista de cada proveedor</h3><Rows empty="Sin proveedores cargados.">{n.suppliers.map((s) => <Row key={s.name} href="/admin/listas" title={s.name} tag={s.expired && <Tag tone="alert">Vencida</Tag>} detail={s.applied_at ? `Actualizada el ${formatDateTime(s.applied_at)}` : "Todavía sin listas"} side={s.valid_until && !s.expired ? `Hasta ${dayOf(new Date(s.valid_until)).split("-").reverse().slice(0, 2).join("/")}` : null} />)}</Rows></div>
        <Profit title="Ganancia por proveedor" rows={c.bySupplier} name={(x) => x} />
        <Profit title="Ganancia por modelo" rows={c.byModel} name={(x) => deviceName(x)} />
      </div>
    </Block>
  );
}
const Profit = ({ title, rows, name }: { title: string; rows: SupplyFlow["bySupplier"]; name: (x: string) => string }) => (
  <div><h3 className="mb-2 font-semibold">{title}</h3><Rows empty="Sin ventas en el período.">{rows.slice(0, 8).map((r) => <Row key={r.name} title={name(r.name)} detail={`${r.units} ${r.units === 1 ? "venta" : "ventas"}, ${formatUsd(r.revenue)}`} side={<strong>{formatUsd(r.profit)}</strong>} />)}</Rows></div>
);
