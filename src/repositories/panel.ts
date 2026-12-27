import "server-only";
import type { Range, RawMetrics } from "@/domain/metrics";
import type {
  AppointmentReason, APPOINTMENT_STATUS_LABEL, KeyOf, LEAD_STATUS_LABEL, ORIGIN_LABEL, PAYMENT_LABEL, PRIORITY_LABEL, PRODUCT_STATUS_LABEL,
  REPAIR_STATUS_LABEL, SERVICE_LABEL, UNIT_COST_LABEL, VARIANT_LABEL,
} from "@/domain/operations";
import type { Condition } from "@/domain/product";
import type { Deduction, QuoteStatus } from "@/domain/quote";
import type { Tx } from "./db";

/** Consultas del panel. Los permisos los aplica la base: un vendedor recibe null o vacío donde no le corresponde. */

const TZ = "America/Argentina/Buenos_Aires";
export const LIST_LIMIT = 200;
const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

// ---------- Inicio ----------
export const metrics = async (tx: Tx, { from, to }: Range) => (await tx`select public.metrics(${from}, ${to}) as m`)[0]!.m as RawMetrics;

export const intentCounts = async (tx: Tx, { from, to }: Range) =>
  (await tx<{ clicks: number; conversations: number; sales: number }[]>`select
    (select count(*) from public.events where type in ('whatsapp_click', 'instagram_click') and (at at time zone ${TZ})::date between ${from} and ${to}) as clicks,
    (select count(*) from public.leads where (conversation_started_at at time zone ${TZ})::date between ${from} and ${to}) as conversations,
    (select count(*) from public.sales where voided_at is null and sold_on between ${from} and ${to}) as sales`)[0]!;

export const staleProducts = (tx: Tx) => tx<ProductRow[]>`select p.*, null as cost, null as acquired_on from public.products p, public.business_settings b
  where p.deleted_at is null and p.published and p.status = 'disponible' and p.origin <> 'proveedor' and p.confirmed_at < now() - make_interval(hours => b.stock_max_age_hours) order by p.confirmed_at`;

// ---------- Inventario ----------
export interface ProductRow {
  id: string; sku: string; slug: string; origin: KeyOf<typeof ORIGIN_LABEL>; model_id: string; storage_gb: number; color: string; condition: Condition;
  battery_pct: number | null; cosmetic: string | null; repair_history: string | null; price_usd: number | null; warranty: string | null; description: string | null;
  photos: { src: string; alt: string }[]; status: KeyOf<typeof PRODUCT_STATUS_LABEL>; published: boolean; featured: boolean; confirmed_at: Date;
  cost: number | null; acquired_on: string | null;
}
export interface ProductFilter { q?: string; origin?: string; status?: string; order?: string; limit?: number }

export const listProducts = (tx: Tx, admin: boolean, f: ProductFilter) => tx<ProductRow[]>`
  select p.*, ${admin ? tx`case when i.cost_usd is not null then c.total end as cost, i.acquired_on` : tx`null as cost, null as acquired_on`}
  from public.products p ${admin ? tx`left join public.product_internal i on i.product_id = p.id left join public.unit_costs_total() c on c.product_id = p.id` : tx``}
  where p.deleted_at is null
    ${f.status ? tx`and p.status = ${f.status}` : tx`and p.status <> 'vendido'`}
    ${f.origin === "capital" ? tx`and p.origin in ('propio', 'permuta')` : f.origin ? tx`and p.origin = ${f.origin}` : tx``}
    ${f.q ? tx`and (p.sku ilike ${like(f.q)} or p.model_id ilike ${like(f.q.replaceAll(" ", "-"))} or p.color ilike ${like(f.q)})` : tx``}
  order by ${admin && f.order === "antiguedad" ? tx`i.acquired_on nulls last` : tx`p.created_at desc`} limit ${f.limit ?? LIST_LIMIT}`;

export const getProduct = async (tx: Tx, id: string) =>
  (await tx<ProductRow[]>`select p.*, null as cost, null as acquired_on from public.products p where id = ${id} and deleted_at is null`)[0];

export interface ProductInternal { cost_usd: number | null; acquired_on: string | null; supplier: string | null; imei: string | null; notes: string | null }
export interface UnitCost { id: number; kind: KeyOf<typeof UNIT_COST_LABEL>; amount_usd: number; spent_on: string; note: string | null }
export async function productAccounts(tx: Tx, id: string) {
  const [internal] = await tx<ProductInternal[]>`select cost_usd, acquired_on, supplier, imei, notes from public.product_internal where product_id = ${id}`;
  const costs = await tx<UnitCost[]>`select * from public.unit_costs where product_id = ${id} order by spent_on, id`;
  const [total] = await tx<{ total: number | null }[]>`select total from public.unit_costs_total() where product_id = ${id}`;
  // Sin costo base no hay total: mostrar 0 haría parecer que todo es ganancia.
  return { internal, costs, total: internal?.cost_usd == null ? null : (total?.total ?? null) };
}
export const productPhotos = (tx: Tx, id: string) => tx<{ id: string; alt: string }[]>`select id, alt from public.product_photos where product_id = ${id} order by position`;

// ---------- Ventas y gastos ----------
export interface SaleRow {
  id: string; reference: string; sold_on: string; price_usd: number; trade_in_usd: number | null; payment: KeyOf<typeof PAYMENT_LABEL>; evidence: string;
  voided_at: Date | null; void_reason: string | null; product_id: string; sku: string; model_id: string; storage_gb: number;
  lead_id: string | null; lead_name: string | null; instagram_username: string | null; seller: string; cost: number | null; fees: number | null;
}
export const listSales = (tx: Tx, admin: boolean, range: Range, tradeOnly: boolean) => tx<SaleRow[]>`
  select s.*, p.sku, p.model_id, p.storage_gb, l.name as lead_name, l.instagram_username, u.display_name as seller,
    ${admin ? tx`c.total as cost, i.fees_usd as fees` : tx`null as cost, null as fees`}
  from public.sales s join public.products p on p.id = s.product_id left join public.leads l on l.id = s.lead_id left join public.profiles u on u.id = s.sold_by
  ${admin ? tx`left join public.sale_internal i on i.sale_id = s.id left join public.unit_costs_total() c on c.product_id = s.product_id` : tx``}
  where s.sold_on between ${range.from} and ${range.to} ${tradeOnly ? tx`and s.trade_in_product_id is not null` : tx``}
  order by s.sold_on desc, s.created_at desc limit 1000`;

export interface Expense { id: number; spent_on: string; category: string; amount_usd: number; note: string | null }
export const listExpenses = (tx: Tx, range: Range) => tx<Expense[]>`select * from public.expenses where spent_on between ${range.from} and ${range.to} order by spent_on desc, id desc limit 1000`;

// ---------- Clientes ----------
export interface LeadRow {
  id: string; name: string | null; instagram_username: string | null; phone: string | null; source: string; campaign: string | null; product_interest: string | null;
  budget_usd: number | null; intent: string | null; status: KeyOf<typeof LEAD_STATUS_LABEL>; priority: KeyOf<typeof PRIORITY_LABEL>; next_follow_up: string | null;
  outcome: string | null; notes: string | null; conversation_started_at: Date | null; created_at: Date; last_interaction_at: Date;
  sku: string | null; model_id: string | null; storage_gb: number | null;
}
export interface LeadFilter { q?: string; status?: string; range?: Range; pending?: "sin-responder" | "seguimiento"; today: string; limit?: number }
export const listLeads = (tx: Tx, f: LeadFilter) => tx<LeadRow[]>`
  select l.*, p.sku, p.model_id, p.storage_gb from public.leads l left join public.products p on p.id = l.product_id where true
    ${f.q ? tx`and (l.name ilike ${like(f.q)} or l.instagram_username ilike ${like(f.q.replace(/^@/, ""))} or regexp_replace(l.phone, '\\D', '', 'g') like ${like(f.q.replace(/\D/g, "") || "sin-digitos")})` : tx``}
    ${f.status ? tx`and l.status = ${f.status}` : tx``}
    ${f.range ? tx`and (l.created_at at time zone ${TZ})::date between ${f.range.from} and ${f.range.to}` : tx``}
    ${f.pending === "sin-responder" ? tx`and l.status in ('nuevo', 'pendiente-respuesta')` : tx``}
    ${f.pending === "seguimiento" ? tx`and l.next_follow_up <= ${f.today} and l.status not in ('venta-confirmada', 'venta-perdida')` : tx``}
  order by ${f.pending === "seguimiento" ? tx`l.next_follow_up` : f.pending ? tx`case l.priority when 'alta' then 0 when 'media' then 1 else 2 end, l.created_at` : tx`l.last_interaction_at desc`}
  limit ${f.limit ?? LIST_LIMIT}`;

export interface RequestRow {
  id: string; reference: string; kind: "canje" | "servicio"; lead_id: string; answers: Record<string, unknown>; quote_status: QuoteStatus; quote_usd: number | null;
  created_at: Date; name: string | null; instagram_username: string | null; sku: string | null; price_usd: number | null;
}
const requestRows = (tx: Tx) => tx`select r.*, l.name, l.instagram_username, p.sku, p.price_usd from public.requests r join public.leads l on l.id = r.lead_id left join public.products p on p.id = r.product_id`;
export const pendingQuotes = (tx: Tx) => tx<RequestRow[]>`${requestRows(tx)} where r.kind = 'canje' and r.quote_status = 'pendiente' and l.status not in ('venta-confirmada', 'venta-perdida', 'sin-resultado') order by r.created_at limit ${LIST_LIMIT}`;

export async function getLead(tx: Tx, id: string) {
  const [lead] = await tx<LeadRow[]>`select l.*, p.sku, p.model_id, p.storage_gb from public.leads l left join public.products p on p.id = l.product_id where l.id = ${id}`;
  if (!lead) return undefined;
  return {
    lead,
    requests: await tx<RequestRow[]>`${requestRows(tx)} where r.lead_id = ${id} order by r.created_at desc`,
    interactions: await tx<{ id: number; kind: string; body: string; created_at: Date; author: string | null }[]>`
      select i.id, i.kind, i.body, i.created_at, u.display_name as author from public.interactions i left join public.profiles u on u.id = i.author where i.lead_id = ${id} order by i.created_at desc`,
    consents: await tx<{ kind: string; evidence: string; created_at: Date }[]>`select kind, evidence, created_at from public.consents where lead_id = ${id} order by created_at desc`,
    appointments: await tx<AppointmentRow[]>`${appointmentRows(tx)} where a.lead_id = ${id} order by lower(a.during) desc`,
    repairs: await tx<RepairRow[]>`${repairRows(tx)} where o.lead_id = ${id} order by o.created_at desc`,
    sales: await tx<{ id: string; reference: string; sold_on: string; price_usd: number }[]>`select id, reference, sold_on, price_usd from public.sales where lead_id = ${id} and voided_at is null order by sold_on desc`,
  };
}
export const leadOptions = (tx: Tx) => tx<{ id: string; name: string | null; instagram_username: string | null; phone: string | null }[]>`
  select id, name, instagram_username, phone from public.leads where coalesce(name, instagram_username, phone) is not null order by last_interaction_at desc limit 500`;

// ---------- Turnos ----------
export interface AppointmentRow {
  id: string; reference: string; token: string; lead_id: string; reason: AppointmentReason; status: KeyOf<typeof APPOINTMENT_STATUS_LABEL>; starts: Date;
  name: string | null; instagram_username: string | null; phone: string | null; sku: string | null; model_id: string | null; storage_gb: number | null; product_status: string | null;
}
const appointmentRows = (tx: Tx) => tx`select a.id, a.reference, a.token, a.lead_id, a.reason, a.status, lower(a.during) as starts, l.name, l.instagram_username, l.phone,
  p.sku, p.model_id, p.storage_gb, p.status as product_status from public.appointments a join public.leads l on l.id = a.lead_id left join public.products p on p.id = a.product_id`;
/** Lo que falta atender: hoy, lo futuro y lo pasado que quedó sin cerrar. */
export const openAppointments = (tx: Tx) => tx<AppointmentRow[]>`${appointmentRows(tx)} where a.status in ('pendiente', 'confirmado') order by lower(a.during) limit ${LIST_LIMIT}`;
export const closedAppointments = (tx: Tx) => tx<AppointmentRow[]>`${appointmentRows(tx)} where a.status not in ('pendiente', 'confirmado') order by lower(a.during) desc limit 30`;
export const bookingSettings = async (tx: Tx) => ({
  settings: (await tx<{ booking_enabled: boolean; slot_minutes: number; notice_hours: number; horizon_days: number }[]>`select booking_enabled, slot_minutes, notice_hours, horizon_days from public.business_settings`)[0]!,
  availability: await tx<{ id: number; weekday: number; starts: string; ends: string }[]>`select id, weekday, to_char(starts, 'HH24:MI') as starts, to_char(ends, 'HH24:MI') as ends from public.availability order by weekday, starts`,
  blocked: await tx<{ day: string; note: string | null }[]>`select day, note from public.blocked_days where day >= current_date - 1 order by day`,
});

// ---------- Reparaciones ----------
export interface RepairRow {
  id: string; reference: string; token: string; lead_id: string; model_id: string; other_model: string | null; service: KeyOf<typeof SERVICE_LABEL>; variant: KeyOf<typeof VARIANT_LABEL> | null;
  fault: string; status: KeyOf<typeof REPAIR_STATUS_LABEL>; price_usd: number | null; approved_on: string | null; public_note: string | null; internal_note: string | null;
  delivered_on: string | null; created_at: Date; name: string | null; instagram_username: string | null; phone: string | null;
}
const repairRows = (tx: Tx) => tx`select o.*, l.name, l.instagram_username, l.phone from public.repair_orders o join public.leads l on l.id = o.lead_id`;
export const listRepairs = (tx: Tx, f: { delivered?: Range; status?: string }) => tx<RepairRow[]>`${repairRows(tx)} where
  ${f.delivered ? tx`o.delivered_on between ${f.delivered.from} and ${f.delivered.to}` : f.status ? tx`o.status = ${f.status}` : tx`o.status not in ('entregado', 'cancelado')`}
  order by o.created_at desc limit ${LIST_LIMIT}`;
export async function getRepair(tx: Tx, id: string) {
  const [order] = await tx<RepairRow[]>`${repairRows(tx)} where o.id = ${id}`;
  if (!order) return undefined;
  const [cost] = await tx<{ cost_usd: number }[]>`select cost_usd from public.repair_internal where order_id = ${id}`;
  const prices = await tx<{ variant: KeyOf<typeof VARIANT_LABEL> | null; price_usd: number }[]>`select variant, price_usd from public.repair_prices
    where service = ${order.service} and model_id = ${order.model_id} and valid_until >= private.today() order by variant`;
  return { order, cost: cost?.cost_usd ?? null, prices };
}
export const getRequest = async (tx: Tx, id: string) => (await tx<RequestRow[]>`${requestRows(tx)} where r.id = ${id}`)[0];

// ---------- Configuración ----------
export interface Settings {
  name: string; instagram: string; whatsapp: string | null; area: string | null; locality: string | null; address: string | null; maps_url: string | null; hours: { days: string; time: string }[] | null;
  order_cutoff: string | null; order_weekdays: number[]; stock_max_age_hours: number; auto_quote: boolean; trade_battery_min: number | null;
}
export const getSettings = async (tx: Tx) => ({
  settings: (await tx<Settings[]>`select * from public.business_settings`)[0]!,
  users: await tx<{ id: string; display_name: string; role: string; active: boolean; email: string }[]>`select * from public.list_users() order by display_name`,
  values: await tx<{ id: number; model_id: string; storage_gb: number; value_usd: number; valid_until: string }[]>`select * from public.trade_values order by model_id desc, storage_gb`,
  deductions: await tx<{ id: number; concept: Deduction; model_id: string | null; amount_usd: number; valid_until: string }[]>`select * from public.trade_deductions order by concept, model_id nulls first`,
  prices: await tx<{ id: number; service: KeyOf<typeof SERVICE_LABEL>; variant: KeyOf<typeof VARIANT_LABEL> | null; model_id: string; price_usd: number; valid_until: string }[]>`select * from public.repair_prices order by service, model_id desc, variant`,
});
