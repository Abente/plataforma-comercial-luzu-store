import "server-only";
import type { Range } from "@/domain/metrics";
import type { Criterion, Reference, Signals, Weights } from "@/domain/opportunity";
import type { OrderStatus } from "@/domain/orders";
import type { PricePolicy, PriceRule } from "@/domain/pricing";
import type { Condition } from "@/domain/product";
import type { Currency, ParsedItem, SupplierProfile } from "@/domain/supplier-list";
import type { Tx } from "./db";

/** Proveedores, listas, ofertas y encargos. Salvo los encargos, todo es solo para administradores: lo impone la base. */

export interface Supplier {
  id: string; name: string; default_currency: Currency | null; default_condition: Condition | null; aliases: Record<string, string>; markers: string[];
  reliability: number | null; notes: string | null; active: boolean;
}
export const listSuppliers = (tx: Tx) => tx<Supplier[]>`select * from public.suppliers order by active desc, name`;
export const profileOf = (s: Supplier): SupplierProfile => ({ defaultCurrency: s.default_currency, defaultCondition: s.default_condition, aliases: s.aliases, markers: s.markers });

export interface SupplySettings { owner_markers: string[]; extra_cost_usd: number; round_to: number; min_margin_pct: number | null; weights: Weights }
export const supplySettings = async (tx: Tx) => (await tx<SupplySettings[]>`select owner_markers, extra_cost_usd, round_to, min_margin_pct, weights from public.supply_settings`)[0]!;
export type RuleRow = PriceRule & { supplier: string | null };
export const priceRules = (tx: Tx) => tx<RuleRow[]>`select r.*, s.name as supplier from public.price_rules r left join public.suppliers s on s.id = r.supplier_id order by r.id desc`;
export const listCriteria = (tx: Tx) => tx<Criterion[]>`select * from public.buying_criteria where active order by id desc`;
export const pricePolicy = (s: SupplySettings, rules: PriceRule[]): PricePolicy => ({ rules, extraCostUsd: s.extra_cost_usd, roundTo: s.round_to, minMarginPct: s.min_margin_pct });

// ---------- Listas ----------
export const MODE_LABEL = { marcados: "Preparar solo los marcados", todo: "Guardar toda la lista, sin elegir nada", oportunidades: "Recomendarme oportunidades", actualizar: "Solo actualizar lo que ya tengo" };
export const SCOPE_LABEL = { completa: "Completa: es todo lo que tiene", parcial: "Parcial: son algunos equipos" };
export const STAR_LABEL = { propias: "Yo, para elegir", proveedor: "El proveedor", ninguna: "No tiene marcas o no importan" };
export interface ImportRow {
  id: string; supplier_id: string; supplier: string; version: number; source: "texto" | "txt" | "csv" | "xlsx"; filename: string | null; scope: keyof typeof SCOPE_LABEL; mode: keyof typeof MODE_LABEL;
  star_source: keyof typeof STAR_LABEL; ars_rate: number | null; listed_on: string; valid_until: Date; skipped_lines: string[]; status: "borrador" | "aplicada" | "deshecha" | "descartada";
  created_at: Date; applied_at: Date | null; items: number; undoable: boolean;
}
const importRows = (tx: Tx) => tx`select i.id, i.supplier_id, s.name as supplier, i.version, i.source, i.filename, i.scope, i.mode, i.star_source, i.ars_rate, i.listed_on, i.valid_until, i.skipped_lines,
  i.status, i.created_at, i.applied_at, (select count(*) from public.import_items x where x.import_id = i.id) as items,
  i.status = 'aplicada' and not exists (select 1 from public.supplier_imports n where n.supplier_id = i.supplier_id and n.status = 'aplicada' and n.version > i.version) as undoable
  from public.supplier_imports i join public.suppliers s on s.id = i.supplier_id`;
export const listImports = (tx: Tx) => tx<ImportRow[]>`${importRows(tx)} order by i.created_at desc limit 60`;
export const getImport = async (tx: Tx, id: string) => (await tx<ImportRow[]>`${importRows(tx)} where i.id = ${id}`)[0];
export const importText = async (tx: Tx, id: string) => (await tx<{ raw_text: string }[]>`select raw_text from public.supplier_imports where id = ${id}`)[0]?.raw_text ?? "";

export interface ItemRow {
  id: number; position: number; raw: string; supplier_ref: string | null; model_id: string | null; storage_gb: number | null; color: string | null; condition: Condition | null; battery_pct: number | null;
  cosmetic: string | null; repairs: string | null; notes: string | null; cost: number | null; currency: Currency | null; cost_usd: number | null; listed: boolean;
  confidence: ParsedItem["confidence"]; issues: string[]; reviewed: boolean; supplier_star: boolean; favorite: boolean; selection: "pendiente" | "seleccionado" | "descartado"; discard_reason: string | null;
  price_usd: number | null; match_kind: "nueva" | "misma" | "dudosa" | "repetida"; match_offer_id: string | null; match_reviewed: boolean;
  /** De la oferta con la que coincide. */
  old_cost: number | null; old_battery: number | null; old_ref: string | null; published_price: number | null;
}
export const importItems = (tx: Tx, id: string) => tx<ItemRow[]>`
  select i.*, o.cost_usd as old_cost, o.battery_pct as old_battery, o.supplier_ref as old_ref, case when p.published then p.price_usd end as published_price
  from public.import_items i left join public.supplier_offers o on o.id = i.match_offer_id left join public.products p on p.id = o.product_id where i.import_id = ${id} order by i.position`;
export const missingOffers = async (tx: Tx, i: ImportRow) => i.scope === "parcial" ? [] : tx<{ id: string; model_id: string; storage_gb: number; color: string | null; published: boolean }[]>`
  select o.id, o.model_id, o.storage_gb, o.color, coalesce(p.published, false) as published from public.supplier_offers o left join public.products p on p.id = o.product_id
  where o.supplier_id = ${i.supplier_id} and o.status = 'vigente' and not exists (select 1 from public.import_items x where x.import_id = ${i.id} and x.match_offer_id = o.id)`;

export async function createImport(tx: Tx, userId: string, i: {
  supplier_id: string; source: string; filename: string | null; scope: string; mode: string; star_source: string; raw_text: string; raw_file: Buffer | null; ars_rate: number | null; listed_on: string; valid_until: string; skipped_lines: string[];
}, items: ParsedItem[]): Promise<string> {
  // Dos cargas a la vez del mismo proveedor no pueden tomar el mismo número de versión.
  await tx`select pg_advisory_xact_lock(hashtext(${i.supplier_id}))`;
  const { skipped_lines, ...row } = i;
  const [{ id }] = (await tx`insert into public.supplier_imports ${tx({ ...row, created_by: userId, version: (await tx`select coalesce(max(version), 0) + 1 as v from public.supplier_imports where supplier_id = ${i.supplier_id}`)[0]!.v as number })}
    returning id`) as unknown as [{ id: string }];
  await tx`update public.supplier_imports set skipped_lines = ${skipped_lines} where id = ${id}`;
  await insertItems(tx, id, items);
  return id;
}
export async function insertItems(tx: Tx, importId: string, items: ParsedItem[]) {
  const rows = items.map((x, position) => ({
    import_id: importId, position, raw: x.raw, supplier_ref: x.supplierRef, model_id: x.modelId, storage_gb: x.storageGb, color: x.color, condition: x.condition, battery_pct: x.batteryPct, cosmetic: x.cosmetic,
    repairs: x.repairs, notes: x.notes, cost: x.cost, currency: x.currency, cost_usd: x.costUsd, listed: x.listed, confidence: x.confidence, issues: x.issues, supplier_star: x.supplierStar, favorite: x.favorite,
  }));
  await tx`insert into public.import_items (import_id, position, raw, supplier_ref, model_id, storage_gb, color, condition, battery_pct, cosmetic, repairs, notes, cost, currency, cost_usd, listed, confidence, issues, supplier_star, favorite)
    select x.import_id, x.position, x.raw, x.supplier_ref, x.model_id, x.storage_gb, x.color, x.condition, x.battery_pct, x.cosmetic, x.repairs, x.notes, x.cost, x.currency, x.cost_usd, x.listed, x.confidence,
      array(select jsonb_array_elements_text(x.issues)), x.supplier_star, x.favorite
    from jsonb_to_recordset(${tx.json(rows as never)}) as x(import_id uuid, position integer, raw text, supplier_ref text, model_id text, storage_gb integer, color text, condition text, battery_pct integer, cosmetic text, repairs text, notes text,
      cost numeric, currency text, cost_usd numeric, listed boolean, confidence jsonb, issues jsonb, supplier_star boolean, favorite boolean)`;
  await tx`select public.match_import(${importId})`;
  await preselect(tx, importId);
}
/** Lo que ya está publicado y sigue en la lista queda elegido, para que actualizar no lo saque de la web. */
export const preselect = (tx: Tx, importId: string) => tx`
  update public.import_items i set selection = 'seleccionado' from public.supplier_imports m
  where m.id = i.import_id and i.import_id = ${importId} and i.selection = 'pendiente' and i.listed and i.match_kind <> 'repetida' and (
    (m.mode = 'marcados' and i.favorite)
    or (i.match_kind = 'misma' and exists (select 1 from public.supplier_offers o join public.products p on p.id = o.product_id where o.id = i.match_offer_id and p.published)))`;

// ---------- Señales para puntuar ----------
export const costReferences = (tx: Tx) => tx<Reference[]>`
  select o.id as "offerId", o.supplier_id as "supplierId", o.model_id as "modelId", o.storage_gb as "storageGb", o.condition, o.battery_pct as "batteryPct", c.cost_usd as "costUsd",
    o.status = 'vigente' and o.valid_until > now() and c.id = (select max(id) from public.offer_costs m where m.offer_id = o.id) as current
  from public.offer_costs c join public.supplier_offers o on o.id = c.offer_id where c.at > now() - interval '180 days'`;
export async function supplySignals(tx: Tx): Promise<Signals> {
  const rows = await tx<{ model_id: string; inquiries: number; sold: number; days: number | null }[]>`select * from public.supply_signals()`;
  const suppliers = await tx<{ id: string; reliability: number | null }[]>`select id, reliability from public.suppliers`;
  const by = <T,>(f: (r: (typeof rows)[number]) => T) => Object.fromEntries(rows.map((r) => [r.model_id, f(r)]));
  return { inquiries: by((r) => r.inquiries), sold: by((r) => r.sold), days: by((r) => r.days), reliability: Object.fromEntries(suppliers.map((s) => [s.id, s.reliability])) };
}

// ---------- Ofertas ----------
export interface OfferRow {
  id: string; supplier_id: string; supplier: string; supplier_ref: string | null; model_id: string; storage_gb: number; color: string | null; condition: Condition; battery_pct: number | null; cosmetic: string | null; repairs: string | null;
  cost_usd: number; favorite: boolean; status: "vigente" | "sin-confirmar" | "no-disponible"; valid_until: Date; confirmed_at: Date; product_id: string | null; published: boolean; price_usd: number | null; live: boolean;
}
export const listOffers = (tx: Tx) => tx<OfferRow[]>`
  select o.*, s.name as supplier, coalesce(p.published, false) as published, p.price_usd, o.status = 'vigente' and o.valid_until > now() as live
  from public.supplier_offers o join public.suppliers s on s.id = o.supplier_id left join public.products p on p.id = o.product_id
  where o.status <> 'no-disponible' order by o.confirmed_at desc, o.model_id desc limit 1500`;

// ---------- Encargos ----------
export interface OrderRow {
  id: string; reference: string; lead_id: string; offer_id: string; model_id: string; storage_gb: number; color: string | null; condition: Condition; battery_pct: number | null; price_usd: number; status: OrderStatus;
  availability_confirmed_at: Date | null; deposit_amount: number | null; deposit_currency: string | null; deposit_usd: number | null; deposit_evidence: string | null; deposit_credited_at: Date | null;
  estimated_on: string | null; unit_id: string | null; delivered_on: string | null; created_at: Date; name: string | null; instagram_username: string | null; phone: string | null; supplier: string | null; cost_usd: number | null;
}
const orderRows = (tx: Tx) => tx`select o.*, l.name, l.instagram_username, l.phone, s.name as supplier, i.cost_usd from public.orders o join public.leads l on l.id = o.lead_id
  left join public.order_internal i on i.order_id = o.id left join public.suppliers s on s.id = i.supplier_id`;
export const listOrders = (tx: Tx, f: { status?: string; group?: string; today?: string }) => tx<OrderRow[]>`${orderRows(tx)} where
  ${f.status ? tx`o.status = ${f.status}` : f.group === "recibir" ? tx`o.status in ('sena-acreditada', 'pedido-realizado', 'en-traslado')`
    : f.group === "saldo" ? tx`o.deposit_usd is not null and o.status not in ('entregado', 'cancelado', 'devolucion-pendiente', 'devolucion-realizada')`
    : f.group === "entregas" ? tx`o.estimated_on <= ${f.today ?? null}::date + 1 and o.status not in ('entregado', 'cancelado', 'devolucion-pendiente', 'devolucion-realizada')`
    : f.group === "cerrados" ? tx`o.status in ('entregado', 'cancelado', 'devolucion-realizada')` : tx`o.status not in ('entregado', 'cancelado', 'devolucion-realizada')`}
  order by o.estimated_on nulls last, o.created_at desc limit 200`;
export async function getOrder(tx: Tx, id: string) {
  const [order] = await tx<OrderRow[]>`${orderRows(tx)} where o.id = ${id}`;
  return order && { order, history: await tx<{ id: number; status: OrderStatus; note: string | null; at: Date; author: string | null }[]>`
    select h.id, h.status, h.note, h.at, u.display_name as author from public.order_history h left join public.profiles u on u.id = h.actor where h.order_id = ${id} order by h.id desc` };
}
export const orderable = (tx: Tx) => tx<{ id: string; sku: string; model_id: string; storage_gb: number; color: string; price_usd: number }[]>`
  select id, sku, model_id, storage_gb, color, price_usd from public.products where origin = 'proveedor' and published and status = 'disponible' and deleted_at is null and private.offer_live(id) order by model_id desc`;
export const deliveryPolicy = async (tx: Tx) => {
  const [s] = await tx<{ order_cutoff: string | null; order_weekdays: number[] }[]>`select order_cutoff, order_weekdays from public.business_settings`;
  const closed = await tx<{ day: string }[]>`select day from public.blocked_days where day >= current_date - 1`;
  return { cutoff: s!.order_cutoff, weekdays: s!.order_weekdays, closedDays: closed.map((d) => d.day) };
};

// ---------- Indicadores ----------
interface Group { name: string; units: number; revenue: number; profit: number }
export interface SupplyFlow { ownSales: number; ownRevenue: number; orderSales: number; orderRevenue: number; deposits: number; depositsUsd: number; orders: number; bySupplier: Group[]; byModel: Group[] }
export interface SupplyNow {
  units: number; capital: number; offers: number; published: number; toConfirm: number; pendingDeposit: number; credited: number; toReceive: number; dueToday: number; dueTomorrow: number; balance: number;
  suppliers: { name: string; applied_at: string | null; valid_until: string | null; expired: boolean | null }[];
}
export const supplyFlow = async (tx: Tx, { from, to }: Range) => (await tx`select public.supply_flow(${from}, ${to}) as r`)[0]!.r as SupplyFlow;
export const supplyNow = async (tx: Tx) => (await tx`select public.supply_now() as r`)[0]!.r as SupplyNow;
export const supplyResults = (tx: Tx) => tx<{ model_id: string; published: number; views: number; inquiries: number; orders: number; sold: number; profit: number }[]>`select * from public.supply_results()`;
export const preferences = (tx: Tx) => tx<{ model_id: string; chosen: number; seen: number }[]>`
  select detail ->> 'model' as model_id, count(*) filter (where decision = 'seleccionado') as chosen, count(*) as seen from public.supply_decisions
  where decision in ('seleccionado', 'no-elegido', 'descartado') and detail ->> 'model' is not null group by 1 order by 2 desc, 3 desc limit 30`;
export const discardReasons = (tx: Tx) => tx<{ reason: string; count: number }[]>`select reason, count(*) as count from public.supply_decisions where decision = 'descartado' and reason is not null group by 1 order by 2 desc limit 15`;
/** De lo que se recomendó con puntuación, cuánto se eligió. */
export const recommendationFit = async (tx: Tx) => (await tx<{ high: number; high_chosen: number; low: number; low_chosen: number }[]>`
  select count(*) filter (where score >= 60) as high, count(*) filter (where score >= 60 and decision = 'seleccionado') as high_chosen, count(*) filter (where score < 60) as low, count(*) filter (where score < 60 and decision = 'seleccionado') as low_chosen
  from public.supply_decisions where decision in ('seleccionado', 'no-elegido', 'descartado')`)[0]!;
