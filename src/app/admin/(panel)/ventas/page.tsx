import { ActionForm } from "@/components/panel/action-form";
import { Check, deviceName, Field, FilterBar, PanelTitle, Person, Row, Rows, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDay } from "@/domain/dates";
import { PAYMENT_LABEL } from "@/domain/operations";
import { formatUsd } from "@/domain/product";
import { listSales } from "@/repositories/panel";
import { panel } from "@/services/panel";
import { rangeOf } from "@/services/params";
import { voidSale } from "../../actions";

export const metadata = { title: "Ventas" };

export default async function SalesPage({ searchParams }: PageProps<"/admin/ventas">) {
  const p = await searchParams;
  const range = rangeOf(p.desde, p.hasta);
  const tradeOnly = p.canje !== undefined;
  const { sales, admin } = await panel(async (tx, user) => ({ admin: user.role === "admin", sales: await listSales(tx, user.role === "admin", range, tradeOnly) }));
  const valid = sales.filter((s) => !s.voided_at);
  const profit = (s: (typeof sales)[number]) => s.price_usd - (s.cost ?? 0) - (s.fees ?? 0);
  const sum = (pick: (s: (typeof sales)[number]) => number) => formatUsd(valid.reduce((t, s) => t + pick(s), 0));
  return (
    <>
      <PanelTitle action={<div className="flex gap-3">{admin && <a download href={`/admin/exportar/ventas?desde=${range.from}&hasta=${range.to}`} className="inline-flex min-h-12 items-center px-2 text-luzu underline underline-offset-4">CSV</a>}<ButtonLink href="/admin/ventas/nueva">Registrar venta</ButtonLink></div>}>Ventas</PanelTitle>
      <FilterBar action="/admin/ventas">
        <Field label="Desde" name="desde" type="date" defaultValue={range.from} />
        <Field label="Hasta" name="hasta" type="date" defaultValue={range.to} />
        <Check label="Solo con canje" name="canje" value="si" defaultChecked={tradeOnly} />
      </FilterBar>
      <p role="status" className="mb-3 text-soft">{valid.length} {valid.length === 1 ? "venta" : "ventas"} por {sum((s) => s.price_usd)}{admin && `. Ganancia de las unidades: ${sum(profit)}`}</p>
      <Rows empty="No hay ventas en ese período.">
        {sales.map((s) => (
          <Row key={s.id} title={deviceName(s.model_id, s.storage_gb)} tag={s.voided_at ? <Tag tone="alert">Anulada</Tag> : s.trade_in_usd ? <Tag>Con canje</Tag> : null}
            detail={<>
              {s.reference}, {formatDay(s.sold_on)}. {s.sku}. {PAYMENT_LABEL[s.payment]}.<br />
              {s.lead_id ? <Person name={s.lead_name} instagram={s.instagram_username} /> : "Sin cliente asociado"}. Vendió {s.seller}.<br />
              Comprobante: {s.evidence}{s.void_reason && <><br />Motivo de anulación: {s.void_reason}</>}
              {admin && !s.voided_at && (
                <details className="mt-2"><summary className="cursor-pointer py-1 underline underline-offset-4">Anular</summary>
                  <ActionForm action={voidSale} submit="Anular venta" variant="secondary" compact confirm="¿Anular la venta? El equipo vuelve a revisión." className="mt-2 grid max-w-sm gap-3"><input type="hidden" name="id" value={s.id} /><Field label="Motivo" name="reason" required maxLength={200} /></ActionForm>
                </details>
              )}
            </>}
            side={<>{formatUsd(s.price_usd)}{s.trade_in_usd && <span className="block text-sm text-soft">Canje {formatUsd(s.trade_in_usd)}</span>}{admin && !s.voided_at && <span className={`block text-sm ${profit(s) < 0 ? "text-error" : "text-luzu"}`}>Gana {formatUsd(profit(s))}</span>}</>} />
        ))}
      </Rows>
    </>
  );
}
