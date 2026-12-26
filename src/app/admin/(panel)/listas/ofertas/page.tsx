import { Star } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/panel/action-form";
import { deviceName, Field, FilterBar, Money, PanelTitle, Select, Tag } from "@/components/panel/ui";
import { ButtonLink } from "@/components/ui/button";
import { formatDateTime, today } from "@/domain/dates";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { panel } from "@/services/panel";
import { one } from "@/services/params";
import { isOpportunity, reviewOffers, type ReviewOffer } from "@/services/supply";
import { acquireOffer, offerAction } from "../../../supply-actions";
import { teachHref } from "../teach";
import { ScoreNote } from "../score";
import { SupplyTabs } from "../tabs";

export const metadata = { title: "Ofertas de proveedores" };
const VIEWS: Record<string, [string, (o: ReviewOffer) => boolean]> = {
  vigentes: ["Vigentes", (o) => o.live],
  publicadas: ["En la web", (o) => o.published && o.live],
  oportunidades: ["Oportunidades sin publicar", (o) => o.live && !o.published && isOpportunity(o.score)],
  favoritas: ["Con mi estrella", (o) => o.favorite],
  confirmar: ["Vencidas o sin confirmar", (o) => !o.live],
};
const LIMIT = 60;

export default async function OffersPage({ searchParams }: PageProps<"/admin/listas/ofertas">) {
  const p = await searchParams;
  const offers = await panel((tx) => reviewOffers(tx), "admin");
  const requested = one(p.ver) ?? "vigentes";
  const view = Object.hasOwn(VIEWS, requested) ? requested : "vigentes";
  const q = (one(p.q) ?? "").toLowerCase();
  const order = one(p.orden);
  const shown = offers.filter((o) => VIEWS[view]![1](o) && (!q || `${deviceName(o.model_id, o.storage_gb)} ${o.color ?? ""} ${o.supplier}`.toLowerCase().includes(q)));
  shown.sort(order === "costo" ? (a, b) => a.cost_usd - b.cost_usd : (a, b) => (b.score.score ?? -1) - (a.score.score ?? -1));
  return (
    <>
      <PanelTitle>Ofertas de proveedores</PanelTitle>
      <SupplyTabs current="/admin/listas/ofertas" />
      <FilterBar action="/admin/listas/ofertas">
        <Field label="Buscar" name="q" defaultValue={q} placeholder="Modelo, color o proveedor" className="max-sm:col-span-2" />
        <Select label="Ver" name="ver" defaultValue={view} options={Object.fromEntries(Object.entries(VIEWS).map(([k, [label, test]]) => [k, `${label} (${offers.filter(test).length})`]))} className="max-sm:col-span-2" />
        <Select label="Orden" name="orden" defaultValue={order ?? ""} empty="Mejor puntaje" options={{ costo: "Menor costo" }} />
      </FilterBar>
      <p className="mb-3 max-w-3xl text-soft" role="status">{shown.length} {shown.length === 1 ? "oferta" : "ofertas"}{shown.length > LIMIT && `. Se muestran las primeras ${LIMIT}`}. No son stock tuyo ni suman al capital.</p>
      <ul className="divide-y divide-line border-y border-line">
        {shown.slice(0, LIMIT).map((o) => (
          <li key={o.id} data-testid="oferta" className="py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">{o.favorite && <Star role="img" aria-label="Con tu estrella" className="size-5 fill-luzu text-luzu" />}{deviceName(o.model_id, o.storage_gb)}{o.published && o.live && <Tag tone="good">En la web</Tag>}{!o.live && <Tag tone="alert">{o.status === "sin-confirmar" ? "Dejó de aparecer" : "Lista vencida"}</Tag>}</h2>
                <p className="mt-1">{[o.color ?? "Color sin dato", CONDITION_LABEL[o.condition], o.battery_pct && `Batería ${o.battery_pct}%`, o.cosmetic].filter(Boolean).join(". ")}</p>
                <p className="mt-0.5 text-sm text-soft">{o.supplier}. Confirmada el {formatDateTime(o.confirmed_at)}. Vale hasta el {formatDateTime(o.valid_until)}.</p>
                <ScoreNote score={o.score} />
              </div>
              <p className="shrink-0 text-right tabular-nums"><strong>{o.price ? formatUsd(o.price) : "Sin precio"}</strong><span className="block text-sm text-soft">Costo {formatUsd(o.cost_usd)}</span>{o.profit !== null && <span className={`block text-sm ${o.belowMin ? "text-error" : "text-soft"}`}>Gana {formatUsd(o.profit)}</span>}</p>
            </div>
            <details className="mt-2">
              <summary className="flex min-h-11 w-fit cursor-pointer items-center font-medium text-luzu underline underline-offset-4">Acciones</summary>
              <div className="mt-2 grid gap-5 rounded-control bg-mist p-4">
                <div className="flex flex-wrap gap-2">
                  <Quick id={o.id} what="favorito" label={o.favorite ? "Quitar estrella" : "Marcar estrella"} />
                  {o.published && <Quick id={o.id} what="retirar" label="Retirar de la web" />}
                  <Quick id={o.id} what="agotar" label="Se agotó" confirm="¿Marcar como agotada? Sale de la web y de esta lista." />
                  {o.live && <ButtonLink href={`/admin/encargos/nuevo?oferta=${o.id}`} variant="secondary" className="min-h-11! py-2!">Crear encargo</ButtonLink>}
                  <Link href={teachHref(o)} className="inline-flex min-h-11 items-center px-3 text-luzu underline underline-offset-4">Explicar por qué</Link>
                  {o.product_id && <Link href={`/admin/inventario/${o.product_id}`} className="inline-flex min-h-11 items-center px-3 text-luzu underline underline-offset-4">Ficha y fotos</Link>}
                </div>
                {o.live ? <ActionForm action={offerAction} submit={o.published ? "Cambiar precio" : "Publicar por encargo"} variant="secondary" className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="what" value="publicar" /><Money label="Precio de venta" name="price" defaultValue={o.price ?? ""} required /></ActionForm>
                  : <ActionForm action={offerAction} submit="Confirmar que sigue" variant="secondary" className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="what" value="confirmar" /><Field label="Vale hasta" name="valid_until" type="date" min={today()} required /></ActionForm>}
                <ActionForm action={acquireOffer} submit="Lo compré para stock" variant="secondary" confirm="¿Sumarlo a tu inventario como unidad propia, en revisión?" className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={o.id} /><Money label="Costo pagado" name="cost" defaultValue={o.cost_usd} required /><Field label="Fecha" name="acquired_on" type="date" defaultValue={today()} max={today()} required /></ActionForm>
              </div>
            </details>
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-soft">No hay ofertas en esta vista.</li>}
      </ul>
    </>
  );
}
const Quick = ({ id, what, label, confirm }: { id: string; what: string; label: string; confirm?: string }) => (
  <ActionForm action={offerAction} submit={label} variant="secondary" compact confirm={confirm} className="grid"><input type="hidden" name="id" value={id} /><input type="hidden" name="what" value={what} /></ActionForm>
);
