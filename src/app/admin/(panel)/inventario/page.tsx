import { deviceName, FilterBar, Field, PanelTitle, Row, Rows, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { today } from "@/domain/dates";
import { labelOf, ORIGIN_LABEL, PRODUCT_STATUS_LABEL } from "@/domain/operations";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { listProducts } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { one } from "@/services/params";

export const metadata = { title: "Inventario" };
const daysSince = (day: string) => Math.round((Date.parse(today()) - Date.parse(day)) / 86_400_000);

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventario">) {
  const p = await searchParams;
  const filter = { q: one(p.q), origin: one(p.origen), status: one(p.estado), order: one(p.orden) };
  const { products, admin } = await panel(async (tx, user) => ({ admin: user.role === "admin", products: await listProducts(tx, user.role === "admin", filter) }));
  const owned = products.filter((x) => x.origin === "propio" || x.origin === "permuta");
  return (
    <>
      <PanelTitle action={admin && <div className="flex gap-3"><a download href="/admin/exportar/inventario" className="inline-flex min-h-12 items-center px-2 text-luzu underline underline-offset-4">CSV</a><ButtonLink href="/admin/inventario/nuevo">Nuevo equipo</ButtonLink></div>}>Inventario</PanelTitle>
      <FilterBar action="/admin/inventario">
        <Field label="Buscar" name="q" defaultValue={filter.q} placeholder="Modelo, SKU o color" className="max-sm:col-span-2" />
        <Select label="Origen" name="origen" defaultValue={filter.origin ?? ""} empty="Todos" options={{ capital: "Capital propio (compra y canje)", ...ORIGIN_LABEL }} />
        <Select label="Estado" name="estado" defaultValue={filter.status ?? ""} empty="Todos menos vendidos" options={PRODUCT_STATUS_LABEL} />
        {admin && <Select label="Orden" name="orden" defaultValue={filter.order ?? ""} empty="Más nuevos" options={{ antiguedad: "Más antiguos en stock" }} />}
      </FilterBar>
      <p className="mb-3 text-soft" role="status">
        {products.length} {products.length === 1 ? "equipo" : "equipos"}
        {admin && filter.status !== "vendido" && `. Capital propio en esta lista: ${formatUsd(owned.reduce((sum, x) => sum + (x.cost ?? 0), 0))}`}
      </p>
      <Rows empty="No hay equipos con esos filtros.">
        {products.map((x) => (
          <Row key={x.id} href={`/admin/inventario/${x.id}`} title={deviceName(x.model_id, x.storage_gb)}
            tag={<><Tag tone={x.status === "disponible" ? "good" : "neutral"}>{PRODUCT_STATUS_LABEL[x.status]}</Tag>{x.published && <Tag>Publicado</Tag>}</>}
            detail={<>{x.sku}. {x.color}, {CONDITION_LABEL[x.condition].toLowerCase()}{x.battery_pct ? `, batería ${x.battery_pct}%` : ""}<br /><strong className="font-medium text-ink">{labelOf(ORIGIN_LABEL, x.origin)}</strong>{x.acquired_on && x.origin !== "proveedor" ? `, ${daysSince(x.acquired_on)} días` : ""}</>}
            side={<>{x.price_usd ? formatUsd(x.price_usd) : "Sin precio"}{x.cost !== null && <span className="block text-sm text-soft">Costo {formatUsd(x.cost)}</span>}</>} />
        ))}
      </Rows>
    </>
  );
}
