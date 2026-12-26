import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/panel/action-form";
import { Block, Check, deviceName, Field, ModelOptions, Money, PanelTitle, Select, STORAGES, Tag } from "@/components/panel/ui";
import type { ButtonVariant } from "@/components/ui/button";
import { dayOf, formatDateTime, formatDay, today } from "@/domain/dates";
import { CONDITION_LABEL, formatUsd } from "@/domain/product";
import { getImport, importText, missingOffers, MODE_LABEL, SCOPE_LABEL } from "@/repositories/supply";
import { panel } from "@/services/panel";
import { isUuid, one } from "@/services/params";
import { isOpportunity, reviewItems, type ReviewItem } from "@/services/supply";
import { applyImport, bulkAction, discardImport, itemAction, reinterpret, saveItem, setImportDates, undoImport } from "../../../supply-actions";
import { teachHref } from "../teach";
import { ScoreNote } from "../score";

export const metadata = { title: "Revisar lista" };
const PAGE = 40;

const needsReview = (i: ReviewItem) => i.issues.length > 0 && !i.reviewed;
const changed = (i: ReviewItem) => i.match_kind === "misma" && i.old_cost !== null && i.cost_usd !== null && i.old_cost !== i.cost_usd;
const VIEWS: Record<string, [string, (i: ReviewItem) => boolean]> = {
  todos: ["Todos", () => true],
  seleccionados: ["Seleccionados", (i) => i.selection === "seleccionado"],
  marcados: ["Con mi estrella", (i) => i.favorite],
  oportunidades: ["Oportunidades", (i) => isOpportunity(i.score)],
  revisar: ["Para revisar", needsReview],
  dudosas: ["¿Es el mismo?", (i) => i.match_kind === "dudosa"],
  nuevos: ["Equipos nuevos", (i) => i.match_kind === "nueva"],
  precios: ["Precios modificados", changed],
  repetidos: ["Repetidos", (i) => i.match_kind === "repetida"],
  margen: ["Margen comprometido", (i) => i.belowMin],
};

export default async function ReviewPage({ params, searchParams }: PageProps<"/admin/listas/[id]">) {
  const [{ id }, p] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const d = await panel(async (tx) => {
    const list = await getImport(tx, id);
    return list && { list, ...(await reviewItems(tx, list)), missing: list.status === "borrador" ? await missingOffers(tx, list) : [], raw: await importText(tx, id) };
  }, "admin");
  if (!d) notFound();
  const { list, items } = d;
  const draft = list.status === "borrador";
  const requested = one(p.ver) ?? "todos";
  const view = Object.hasOwn(VIEWS, requested) ? requested : "todos";
  const open = Number(one(p.fila));
  const shown = items.filter(VIEWS[view]![1]);
  // Con "recomendarme oportunidades" se empieza por el puntaje; si no, se respeta el orden de la lista.
  if (list.mode === "oportunidades" || view === "oportunidades") shown.sort((a, b) => (b.score.score ?? -1) - (a.score.score ?? -1));
  const page = Math.max(1, Math.min(Number(one(p.pagina)) || 1, Math.ceil(shown.length / PAGE) || 1));
  const count = (v: string) => items.filter(VIEWS[v]![1]).length;
  const href = (next: Record<string, string | number>) => `/admin/listas/${id}?${new URLSearchParams({ ver: view, pagina: String(page), ...Object.fromEntries(Object.entries(next).map(([k, v]) => [k, String(v)])) })}`;
  const selected = count("seleccionados");
  const low = items.filter((i) => i.selection === "seleccionado" && i.belowMin).length;

  return (
    <>
      <PanelTitle action={<Link href="/admin/listas" className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">Todas las listas</Link>}>{list.supplier}, versión {list.version}</PanelTitle>
      <p className="-mt-3 mb-6 max-w-3xl text-soft">
        Lista del {formatDay(list.listed_on)}. {SCOPE_LABEL[list.scope].split(":")[0]}, vale hasta el {formatDay(dayOf(list.valid_until))}. {MODE_LABEL[list.mode]}.
        {list.applied_at && ` ${list.status === "deshecha" ? "Se había aplicado" : "Aplicada"} el ${formatDateTime(list.applied_at)}.`}
      </p>

      {list.undoable && (
        <ActionForm action={undoImport} submit="Deshacer importación" variant="secondary" confirm="¿Volver las ofertas y publicaciones de este proveedor a como estaban antes de esta lista? No toca encargos ni ventas."><input type="hidden" name="id" value={id} /></ActionForm>
      )}
      <nav aria-label="Resumen de la lista" className="my-6">
        <ul className="flex flex-wrap gap-2">
          {Object.entries(VIEWS).map(([key, [label]]) => (key === "todos" || key === view || count(key) > 0) && (
            <li key={key}><Link href={`/admin/listas/${id}?ver=${key}`} scroll={false} aria-current={key === view || undefined} className="flex min-h-11 items-center gap-2 rounded-full border border-field px-4 aria-[current=true]:border-luzu aria-[current=true]:bg-luzu aria-[current=true]:text-white">{label} <strong className="tabular-nums">{count(key)}</strong></Link></li>
          ))}
        </ul>
        {d.missing.length > 0 && (
          <details className="mt-4 rounded-control bg-mist p-4">
            <summary className="min-h-6 cursor-pointer font-medium">{d.missing.length} que dejaron de aparecer{d.missing.some((m) => m.published) && `, ${d.missing.filter((m) => m.published).length} en la web`}</summary>
            <p className="mt-2 text-sm text-soft">Al aplicar la lista salen de la web y quedan sin confirmar.</p>
            <ul className="mt-2 list-disc pl-5">{d.missing.slice(0, 60).map((m) => <li key={m.id}>{deviceName(m.model_id, m.storage_gb)}{m.color && `, ${m.color.toLowerCase()}`}{m.published && " (publicado)"}</li>)}</ul>
          </details>
        )}
      </nav>

      {draft && (
        <div className="mb-6 flex flex-wrap gap-x-3 gap-y-3 border-y border-line py-4">
          {count("dudosas") > 0 && <><Bulk id={id} what="misma" label="Todos los dudosos son los mismos" /><Bulk id={id} what="otra" label="Todos los dudosos son otros" /></>}
          {count("marcados") > 0 && <Bulk id={id} what="favoritos" label="Seleccionar los de mi estrella" />}
          {selected > 0 && <Bulk id={id} what="ninguno" label="Quitar selección" />}
          <Bulk id={id} what="puntaje" label="Seleccionar por puntaje" className="flex flex-wrap items-end gap-3"><Field label="Desde" name="score" type="number" min={0} max={100} required className="w-24" /></Bulk>
        </div>
      )}

      <p role="status" className="mb-2 text-soft">{shown.length} {shown.length === 1 ? "equipo" : "equipos"}{shown.length > PAGE && `, página ${page} de ${Math.ceil(shown.length / PAGE)}`}</p>
      <ul className="divide-y divide-line border-y border-line">
        {shown.slice((page - 1) * PAGE, page * PAGE).map((i) => (
          <li key={i.id} id={`fila-${i.id}`} data-testid="fila" className="scroll-mt-32 py-5">
            <Item item={i} />
            {draft && (i.id === open ? <Edit item={i} importId={id} close={`${href({})}#fila-${i.id}`} /> : (
              <div className="mt-3 flex flex-wrap gap-2">
                {i.match_kind === "dudosa" && <><Act i={i} list={id} what="misma" label="Es el mismo" variant="secondary" /><Act i={i} list={id} what="otra" label="Es otro" variant="secondary" /></>}
                {i.listed && i.match_kind !== "repetida" && (i.selection === "seleccionado" ? <Act i={i} list={id} what="quitar" label="Quitar de la selección" /> : <Act i={i} list={id} what="seleccionar" label="Seleccionar" variant="secondary" />)}
                {needsReview(i) && i.model_id && i.storage_gb && i.condition && i.color && i.cost_usd && (i.condition === "nuevo" || i.battery_pct) && <Act i={i} list={id} what="aprobar" label="Está bien" variant="secondary" />}
                <Act i={i} list={id} what="favorito" label={i.favorite ? "Quitar estrella" : "Marcar estrella"} />
                <Link href={`${href({ fila: i.id })}#fila-${i.id}`} className="inline-flex min-h-11 items-center px-4 font-medium text-luzu underline underline-offset-4">Editar</Link>
              </div>
            ))}
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-soft">No hay equipos en esta vista.</li>}
      </ul>
      {shown.length > PAGE && (
        <nav aria-label="Páginas" className="mt-4 flex justify-between">
          {page > 1 ? <Link href={href({ pagina: page - 1 })} className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">Anteriores</Link> : <span />}
          {page * PAGE < shown.length && <Link href={href({ pagina: page + 1 })} className="inline-flex min-h-11 items-center text-luzu underline underline-offset-4">Siguientes</Link>}
        </nav>
      )}

      <div className="mt-10">
        {draft && (
          <Block title="Aplicar la lista">
            <p className="mb-4 max-w-2xl text-soft">{selected === 0 ? "No hay equipos seleccionados: se guarda como información interna y nada de este proveedor queda en la web." : `Se publican ${selected} «por encargo», al precio que ves en cada fila. El resto queda como información interna.`} No cambia tu stock propio.</p>
            <ActionForm action={applyImport} submit={selected === 0 ? "Guardar sin publicar" : `Publicar ${selected} y aplicar`} confirm="¿Aplicar esta lista? Después la podés deshacer.">
              <input type="hidden" name="id" value={id} />
              {low > 0 && <Check label={`Apruebo ${low === 1 ? "1 equipo" : `${low} equipos`} por debajo del margen mínimo`} name="low_margin" />}
            </ActionForm>
          </Block>
        )}
        <Block title="Lista original">
          {list.skipped_lines.length > 0 && <div className="mb-4"><p className="font-medium">Renglones que no se tomaron como equipos</p><ul className="mt-1 list-disc pl-5 text-soft">{list.skipped_lines.slice(0, 60).map((l, n) => <li key={n} className="break-words">{l}</li>)}</ul></div>}
          <details><summary className="min-h-11 cursor-pointer font-medium text-luzu underline underline-offset-4">Ver el texto como llegó</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-control bg-mist p-4 text-sm" tabIndex={0}>{d.raw.slice(0, 60_000)}</pre></details>
          {draft && (
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ActionForm action={setImportDates} submit="Guardar" variant="secondary" className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="id" value={id} /><Field label="Vale hasta" name="valid_until" type="date" min={today()} defaultValue={dayOf(list.valid_until)} required /><Select label="La lista es" name="scope" options={SCOPE_LABEL} defaultValue={list.scope} /></ActionForm>
              <div className="flex flex-wrap items-end gap-3">
                <ActionForm action={reinterpret} submit="Leer de nuevo" variant="secondary" confirm="¿Volver a leer el original? Se pierde lo que corregiste a mano en esta lista."><input type="hidden" name="id" value={id} /></ActionForm>
                <ActionForm action={discardImport} submit="Descartar lista" variant="ghost" confirm="¿Descartar esta lista sin aplicarla?"><input type="hidden" name="id" value={id} /></ActionForm>
              </div>
            </div>
          )}
        </Block>
      </div>
    </>
  );
}

const Bulk = ({ id, what, label, children, className }: { id: string; what: string; label: string; children?: ReactNode; className?: string }) => (
  <ActionForm action={bulkAction} submit={label} variant="secondary" compact className={className ?? "grid"}><input type="hidden" name="import_id" value={id} /><input type="hidden" name="what" value={what} />{children}</ActionForm>
);
const Act = ({ i, list, what, label, variant = "ghost" }: { i: ReviewItem; list: string; what: string; label: string; variant?: ButtonVariant }) => (
  <ActionForm action={itemAction} submit={label} variant={variant} compact className="grid"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="import_id" value={list} /><input type="hidden" name="what" value={what} /></ActionForm>
);
const percent = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

function Item({ item: i }: { item: ReviewItem }) {
  const matched = i.match_kind === "misma" ? "Ya la tenías" : i.match_kind === "dudosa" ? "Puede ser una que ya tenías" : i.match_kind === "repetida" ? "Repetida en esta lista" : "Nueva";
  return (
    <div className="grid gap-x-8 gap-y-3 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">
          {i.favorite && <Star role="img" aria-label="Con tu estrella" className="size-5 fill-luzu text-luzu" />}
          {i.model_id ? deviceName(i.model_id, i.storage_gb) : "Modelo sin reconocer"}
          {i.selection !== "pendiente" && <Tag tone={i.selection === "seleccionado" ? "good" : "neutral"}>{i.selection === "seleccionado" ? "Seleccionado" : "Descartado"}</Tag>}
          {!i.listed && <Tag tone="alert">Agotado</Tag>}
          {i.published_price !== null && <Tag>En la web a {formatUsd(i.published_price)}</Tag>}
        </h3>
        <p className="mt-1">{[i.color ?? "Color sin dato", i.condition ? CONDITION_LABEL[i.condition] : "Condición sin dato", i.battery_pct ? `Batería ${i.battery_pct}%` : i.condition !== "nuevo" && "Batería sin dato", i.cosmetic, i.repairs && `Reparaciones: ${i.repairs}`, i.supplier_ref && `Código ${i.supplier_ref}`].filter(Boolean).join(". ")}</p>
        <p className="mt-1 break-words text-sm text-soft">«{i.raw}»</p>
        {i.issues.length > 0 && !i.reviewed && <ul className="mt-2 list-disc pl-5 text-sm text-error">{i.issues.map((x) => <li key={x}>{x}</li>)}</ul>}
        <p className="mt-1.5 text-sm text-soft">{matched}. {i.reviewed ? "Revisado por vos" : `Confianza de lectura: ${i.trust}%`}.{i.supplier_star && " Destacado por el proveedor."}{i.discard_reason && ` Motivo: ${i.discard_reason}.`}</p>
        <ScoreNote score={i.score} />
      </div>
      <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-2 self-start rounded-control bg-mist p-4 tabular-nums">
        <Fact label="Costo">{i.cost_usd ? formatUsd(i.cost_usd) : i.cost ? i.cost.toLocaleString("es-AR") : "Sin dato"}{changed(i) && <span className="block text-sm font-normal">antes {formatUsd(i.old_cost!)}</span>}</Fact>
        <Fact label="Precio de venta">{i.price ? formatUsd(i.price) : "Sin regla"}{i.suggested !== null && i.suggested !== i.price && <span className="block text-sm font-normal">sugerido {formatUsd(i.suggested)}</span>}</Fact>
        <Fact label="Ganancia">{i.profit === null ? "—" : formatUsd(i.profit)}</Fact>
        <Fact label="Margen"><span className={i.belowMin ? "text-error" : ""}>{i.marginPct === null ? "—" : percent(i.marginPct)}</span></Fact>
      </dl>
    </div>
  );
}
const Fact = ({ label, children }: { label: string; children: ReactNode }) => <div><dt className="text-sm text-soft">{label}</dt><dd className="font-semibold">{children}</dd></div>;

function Edit({ item: i, importId, close }: { item: ReviewItem; importId: string; close: string }) {
  return (
    <div className="mt-4 grid gap-6 rounded-control border border-line p-4">
      <ActionForm action={saveItem} submit="Guardar y dar por revisado" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <input type="hidden" name="id" value={i.id} /><input type="hidden" name="import_id" value={importId} />
        <Select label="Modelo" name="model_id" defaultValue={i.model_id ?? ""} empty="Sin dato" className="max-sm:col-span-2"><ModelOptions /></Select>
        <Select label="Capacidad" name="storage_gb" defaultValue={i.storage_gb ?? ""} empty="Sin dato" options={STORAGES} />
        <Field label="Color" name="color" defaultValue={i.color ?? ""} maxLength={40} />
        <Select label="Condición" name="condition" defaultValue={i.condition ?? ""} empty="Sin dato" options={CONDITION_LABEL} />
        <Field label="Batería (%)" name="battery_pct" type="number" min={1} max={100} defaultValue={i.battery_pct ?? ""} />
        <Field label="Costo" name="cost" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={i.cost ?? ""} />
        <Select label="Moneda" name="currency" defaultValue={i.currency ?? ""} empty="Sin dato" options={{ USD: "Dólares", ARS: "Pesos" }} />
        <Money label="Precio de venta" name="price_usd" defaultValue={i.price_usd ?? ""} placeholder={i.price?.toString()} hint="Vacío: el de tu regla." />
        <Field label="Código del proveedor" name="supplier_ref" defaultValue={i.supplier_ref ?? ""} maxLength={60} />
        <Field label="Estado estético" name="cosmetic" defaultValue={i.cosmetic ?? ""} maxLength={200} className="max-sm:col-span-2" />
        <Field label="Reparaciones" name="repairs" defaultValue={i.repairs ?? ""} maxLength={300} className="col-span-2" />
      </ActionForm>
      <ActionForm action={itemAction} submit="Descartar" variant="ghost" className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="import_id" value={importId} /><input type="hidden" name="what" value="descartar" /><Field label="Motivo del descarte (opcional)" name="reason" maxLength={120} /></ActionForm>
      <Link href={teachHref(i)} className="inline-flex min-h-11 w-fit items-center font-medium text-luzu underline underline-offset-4">Explicar por qué es buena o mala oferta</Link>
      <Link href={close} className="inline-flex min-h-11 w-fit items-center text-luzu underline underline-offset-4">Cerrar edición</Link>
    </div>
  );
}
