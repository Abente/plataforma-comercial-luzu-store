"use server";

import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { isDay } from "@/domain/dates";
import { formatStorage, getModel } from "@/domain/iphone-models";
import {
  APPOINTMENT_REASON_LABEL, APPOINTMENT_STATUS_LABEL, CONSENT_LABEL, INTERACTION_LABEL, LEAD_STATUS_LABEL, ORIGIN_LABEL, PAYMENT_LABEL,
  PRIORITY_LABEL, PRODUCT_STATUS_LABEL, REPAIR_STATUS_LABEL, ROLE_LABEL, SERVICE_LABEL, UNIT_COST_LABEL, VARIANT_LABEL, type KeyOf,
} from "@/domain/operations";
import { CONDITIONS } from "@/domain/product";
import { DEDUCTIONS } from "@/domain/quote";
import { instagramSchema } from "@/domain/requests";
import { z } from "@/domain/zod";
import { hashPassword, MIN_PASSWORD } from "@/services/password";
import { login, logout } from "@/services/session";
import { staffAction, type ActionState } from "@/services/staff-action";

// ---------- Campos ----------
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max, `Máximo ${max} caracteres.`).nullish()).transform((v) => v ?? null);
const required = (what: string, max: number) => z.string(`Falta ${what}.`).trim().min(1, `Falta ${what}.`).max(max, `${what}: máximo ${max} caracteres.`);
const money = (what: string) => z.coerce.number(`Revisá ${what}.`).min(0, `Revisá ${what}.`).max(999_999, `Revisá ${what}.`).transform((n) => Math.round(n * 100) / 100);
const optionalMoney = (what: string) => z.preprocess(blankToNull, money(what).nullish()).transform((v) => v ?? null);
const optionalInt = (min: number, max: number, message: string) => z.preprocess(blankToNull, z.coerce.number(message).int(message).min(min, message).max(max, message).nullish()).transform((v) => v ?? null);
const day = (what: string) => z.string().refine(isDay, `Revisá ${what}.`);
const optionalDay = (what: string) => z.preprocess(blankToNull, day(what).nullish()).transform((v) => v ?? null);
const uuid = z.uuid("Registro inválido.");
const optionalUuid = z.preprocess(blankToNull, uuid.nullish()).transform((v) => v ?? null);
const checkbox = z.preprocess((v) => v === "on", z.boolean());
const oneOf = <T extends Record<string, string>>(map: T, message = "Elegí una opción válida.") =>
  z.string(message).refine((v): v is KeyOf<T> => Object.hasOwn(map, v), message);
const model = z.string("Elegí el modelo.").refine((id) => getModel(id) !== undefined, "Elegí un modelo de la lista.");
const phone = z.preprocess(blankToNull, z.string().max(25).refine((v) => /^\D*(\d\D*){10,13}$/.test(v), "El celular va con código de área.").nullish()).transform((v) => v ?? null);

// ---------- Sesión ----------
export async function signIn(input: FormData): Promise<ActionState> {
  if (!env.hasDatabase) return { ok: false, message: "El panel no está disponible." };
  const parsed = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(input));
  const result = parsed.success ? await login(parsed.data.email, parsed.data.password) : "invalido";
  if (result === "ok") redirect("/admin");
  return {
    ok: false,
    message: {
      invalido: "El correo o la contraseña no coinciden.",
      bloqueado: "Demasiados intentos con esta cuenta. Esperá 15 minutos.",
      limite: "Demasiados intentos. Probá más tarde.",
    }[result],
  };
}
export async function signOut(): Promise<void> {
  await logout();
  redirect("/admin/ingresar");
}

// ---------- Inventario ----------
const productSchema = z.object({
  id: optionalUuid,
  origin: oneOf(ORIGIN_LABEL),
  model_id: model,
  storage_gb: z.coerce.number("Elegí la capacidad.").int(),
  color: required("el color", 40),
  condition: z.enum(CONDITIONS, "Elegí la condición."),
  battery_pct: optionalInt(1, 100, "La batería va de 1 a 100."),
  cosmetic: text(200), repair_history: text(300), warranty: text(300), description: text(1500),
  price_usd: optionalMoney("el precio"),
  cost_usd: optionalMoney("el costo"),
  acquired_on: optionalDay("la fecha de compra"),
  supplier: text(120), imei: text(40), notes: text(500),
  published: checkbox, featured: checkbox,
})
  .refine((d) => getModel(d.model_id)?.storagesGb.includes(d.storage_gb), "Ese modelo no existe con esa capacidad.")
  .refine((d) => d.origin === "proveedor" || (d.cost_usd !== null && d.acquired_on !== null), "El stock propio y los canjes necesitan costo y fecha: sin eso el capital queda mal.")
  .refine((d) => !d.published || d.price_usd, "Para publicarlo falta el precio.")
  .refine((d) => !d.published || d.condition === "nuevo" || d.battery_pct !== null, "Para publicar un usado falta la batería.");

export const saveProduct = async (input: FormData) =>
  staffAction(productSchema, input, async (tx, { id, cost_usd, acquired_on, supplier, imei, notes, ...p }) => {
    let productId = id;
    if (productId) {
      await tx`update public.products set ${tx(p)} where id = ${productId}`;
    } else {
      const sku = (await tx`select public.next_sku() as sku`)[0]!.sku as string;
      const slug = `${p.model_id}-${formatStorage(p.storage_gb).replace(" ", "")}-${sku}`.toLowerCase();
      productId = (await tx`insert into public.products ${tx({ ...p, sku, slug })} returning id`)[0]!.id as string;
    }
    const internal = { cost_usd, acquired_on, supplier, imei, notes };
    await tx`insert into public.product_internal ${tx({ product_id: productId, ...internal })} on conflict (product_id) do update set ${tx(internal)}`;
    return id ? {} : { to: `/admin/inventario/${productId}` };
  }, "admin");

export const setProductStatus = async (input: FormData) =>
  staffAction(z.object({ id: uuid, status: oneOf(PRODUCT_STATUS_LABEL) }), input, async (tx, d) => {
    await tx`select public.set_product_status(${d.id}, ${d.status})`;
    return { message: "Estado y stock confirmados." };
  });

export const removeProduct = async (input: FormData) =>
  staffAction(z.object({ id: uuid }), input, async (tx, d) => {
    await tx`update public.products set deleted_at = now(), published = false, status = 'no-disponible' where id = ${d.id}`;
    return { to: "/admin/inventario" };
  }, "admin");

export const addUnitCost = async (input: FormData) =>
  staffAction(z.object({ product_id: uuid, kind: oneOf(UNIT_COST_LABEL), amount_usd: money("el importe"), spent_on: day("la fecha"), note: text(200) }), input,
    async (tx, d) => { await tx`insert into public.unit_costs ${tx(d)}`; }, "admin");

export const addPhoto = async (input: FormData) =>
  staffAction(z.object({ product_id: uuid, alt: required("la descripción de la foto", 160), photo: z.instanceof(File, { error: "Elegí una foto." }).refine((f) => f.size > 0 && f.size <= 4_000_000, "La foto no puede superar los 4 MB.") }), input,
    async (tx, d) => {
      const { default: sharp } = await import("sharp");
      let data: Buffer;
      try {
        // Se vuelve a codificar: descarta archivos que no son imágenes y borra la ubicación guardada en la foto.
        data = await sharp(Buffer.from(await d.photo.arrayBuffer()), { limitInputPixels: 50_000_000 })
          .rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      } catch {
        throw Object.assign(new Error("ese archivo no es una foto que podamos leer"), { code: "P0001" });
      }
      await tx`insert into public.product_photos (product_id, alt, position, data)
        select ${d.product_id}, ${d.alt}, coalesce(max(position) + 1, 0), ${data} from public.product_photos where product_id = ${d.product_id}`;
      return { message: "Foto cargada." };
    }, "admin");

// ---------- Ventas ----------
const saleSchema = z.object({
  product_id: uuid, lead_id: optionalUuid, price: money("el precio"), fees: optionalMoney("los gastos"), sold_on: day("la fecha"),
  payment: oneOf(PAYMENT_LABEL), evidence: required("el comprobante", 300).min(3, "Describí el comprobante."),
  paid: z.literal("on", "Confirmá que el pago está acreditado."),
  trade: checkbox, trade_usd: optionalMoney("el valor de toma"), trade_model: text(40), trade_storage: optionalInt(1, 4096, "Elegí la capacidad del equipo recibido."),
  trade_color: text(40), trade_battery: optionalInt(1, 100, "La batería va de 1 a 100."), trade_imei: text(40),
})
  .refine((d) => !d.trade || (d.trade_usd && getModel(d.trade_model ?? "")?.storagesGb.includes(d.trade_storage ?? 0) && d.trade_color), "Del equipo recibido faltan modelo, capacidad, color o valor de toma.");

export const registerSale = async (input: FormData) =>
  staffAction(saleSchema, input, async (tx, { trade, ...d }) => {
    const sale = trade ? d : { ...d, trade_usd: null };
    await tx`select public.register_sale(${tx.json(sale)})`;
    return { to: "/admin/ventas" };
  });
export const voidSale = async (input: FormData) =>
  staffAction(z.object({ id: uuid, reason: required("el motivo", 200) }), input, async (tx, d) => {
    await tx`select public.void_sale(${d.id}, ${d.reason})`;
    return { message: "Venta anulada. El equipo volvió a revisión." };
  }, "admin");
export const addExpense = async (input: FormData) =>
  staffAction(z.object({ spent_on: day("la fecha"), category: required("la categoría", 60), amount_usd: money("el importe"), note: text(200) }), input,
    async (tx, d) => { await tx`insert into public.expenses ${tx(d)}`; }, "admin");

// ---------- Clientes ----------
const leadSchema = z.object({
  id: optionalUuid, name: text(60), phone,
  instagram_username: z.preprocess((v) => v ?? "", instagramSchema).transform((v) => v || null),
  source: text(60), status: oneOf(LEAD_STATUS_LABEL), priority: oneOf(PRIORITY_LABEL), product_interest: text(120), budget_usd: optionalMoney("el presupuesto"),
  intent: text(120), next_follow_up: optionalDay("el próximo seguimiento"), outcome: text(200), notes: text(1000),
}).refine((d) => d.name ?? d.phone ?? d.instagram_username, "Cargá al menos nombre, celular o usuario de Instagram.");

export const saveLead = async (input: FormData) =>
  staffAction(leadSchema, input, async (tx, { id, source, ...d }) => {
    if (id) {
      await tx`update public.leads set ${tx(d)} where id = ${id}`;
      return;
    }
    const [row] = await tx`insert into public.leads ${tx({ ...d, source: source ?? "carga manual" })} returning id`;
    return { to: `/admin/clientes/${row!.id}` };
  });
export const addInteraction = async (input: FormData) =>
  staffAction(z.object({ lead_id: uuid, kind: oneOf(INTERACTION_LABEL), body: required("el detalle", 1000), answered: checkbox }), input, async (tx, d, user) => {
    await tx`insert into public.interactions (lead_id, kind, body, author) values (${d.lead_id}, ${d.kind}, ${d.body}, ${user.id})`;
    // Una nota interna no es contacto con el cliente.
    if (d.kind !== "nota") await tx`update public.leads set last_interaction_at = now(), conversation_started_at = coalesce(conversation_started_at, now()) where id = ${d.lead_id}`;
    if (d.answered) await tx`update public.leads set status = 'en-asesoramiento' where id = ${d.lead_id} and status in ('nuevo', 'pendiente-respuesta')`;
  });
export const addConsent = async (input: FormData) =>
  staffAction(z.object({ lead_id: uuid, kind: oneOf(CONSENT_LABEL), evidence: required("dónde quedó registrado", 200) }), input,
    async (tx, d) => { await tx`insert into public.consents ${tx(d)}`; });
export const eraseLead = async (input: FormData) =>
  staffAction(z.object({ id: uuid }), input, async (tx, d) => {
    await tx`select public.erase_lead(${d.id})`;
    return { to: "/admin/clientes" };
  }, "admin");

export const quoteRequest = async (input: FormData) =>
  staffAction(z.object({ id: uuid, quote_status: z.enum(["pendiente", "preliminar", "definitiva"]), quote_usd: optionalMoney("el importe"), inspected: checkbox })
    .refine((d) => d.quote_status === "pendiente" || d.quote_usd, "Falta el importe de la cotización.")
    .refine((d) => d.quote_status !== "definitiva" || d.inspected, "La definitiva exige haber revisado el equipo en persona."), input, async (tx, d, user) => {
    const final = d.quote_status === "definitiva";
    await tx`update public.requests set quote_status = ${d.quote_status}, quote_usd = ${d.quote_status === "pendiente" ? null : d.quote_usd},
      inspected_by = ${final ? user.id : null}, inspected_at = ${final ? new Date() : null} where id = ${d.id}`;
    if (d.quote_status !== "pendiente") {
      await tx`update public.leads set status = 'cotizado' where id = (select lead_id from public.requests where id = ${d.id}) and status in ('nuevo', 'pendiente-respuesta', 'en-asesoramiento')`;
    }
  });

// ---------- Turnos ----------
export const setAppointment = async (input: FormData) =>
  staffAction(z.object({ id: uuid, status: oneOf(APPOINTMENT_STATUS_LABEL) }), input, async (tx, d) => {
    const [row] = await tx`update public.appointments set status = ${d.status} where id = ${d.id} returning lead_id`;
    if (d.status === "confirmado") {
      await tx`update public.leads set status = 'visita-coordinada' where id = ${row!.lead_id} and status not in ('venta-confirmada', 'postventa')`;
    }
    return { message: APPOINTMENT_STATUS_LABEL[d.status] + "." };
  });
export const addAppointment = async (input: FormData) =>
  staffAction(z.object({ lead_id: uuid, reason: oneOf(APPOINTMENT_REASON_LABEL), day: day("la fecha"), time: z.string().regex(/^\d{2}:\d{2}$/, "Revisá la hora.") }), input, async (tx, d) => {
    await tx`insert into public.appointments (reference, lead_id, reason, during, status)
      select private.reference('T'), ${d.lead_id}, ${d.reason}, tstzrange(s.at, s.at + make_interval(mins => b.slot_minutes)), 'confirmado'
      from public.business_settings b, lateral (select (${`${d.day} ${d.time}`}::timestamp at time zone 'America/Argentina/Buenos_Aires') as at) s`;
    await tx`update public.leads set status = 'visita-coordinada' where id = ${d.lead_id} and status not in ('venta-confirmada', 'postventa')`;
    return { message: "Turno confirmado." };
  });
export const saveBooking = async (input: FormData) =>
  staffAction(z.object({
    booking_enabled: checkbox, slot_minutes: z.coerce.number().refine((n) => [15, 20, 30, 45, 60, 90].includes(n), "Elegí una duración."),
    notice_hours: z.coerce.number().int().min(0).max(72), horizon_days: z.coerce.number().int().min(1).max(60),
  }), input, async (tx, d) => { await tx`update public.business_settings set ${tx(d)}`; }, "admin");
export const addAvailability = async (input: FormData) =>
  staffAction(z.object({ weekday: z.coerce.number().int().min(0).max(6), starts: z.string().regex(/^\d{2}:\d{2}$/, "Revisá la hora."), ends: z.string().regex(/^\d{2}:\d{2}$/, "Revisá la hora.") })
    .refine((d) => d.ends > d.starts, "La hora de cierre tiene que ser posterior."), input, async (tx, d) => { await tx`insert into public.availability ${tx(d)}`; }, "admin");
export const addBlockedDay = async (input: FormData) =>
  staffAction(z.object({ day: day("la fecha"), note: text(120) }), input, async (tx, d) => {
    await tx`insert into public.blocked_days ${tx(d)}`;
    const [{ count }] = (await tx`select count(*) from public.appointments where status in ('pendiente', 'confirmado')
      and (lower(during) at time zone 'America/Argentina/Buenos_Aires')::date = ${d.day}`) as unknown as [{ count: number }];
    return { message: count > 0 ? `Día bloqueado. Ya había ${count} turno(s): avisales y cancelalos.` : "Día bloqueado." };
  }, "admin");

// ---------- Reparaciones ----------
const repairFields = {
  service: oneOf(SERVICE_LABEL), variant: z.preprocess(blankToNull, oneOf(VARIANT_LABEL).nullish()).transform((v) => v ?? null),
  fault: required("la falla", 600), price_usd: optionalMoney("el presupuesto"), public_note: text(400), internal_note: text(1000),
};
export const createRepair = async (input: FormData) =>
  staffAction(z.object({ lead_id: uuid, request_id: optionalUuid, model_id: required("el modelo", 40), other_model: text(60), ...repairFields })
    .refine((d) => getModel(d.model_id) !== undefined || (d.model_id === "otro" && d.other_model), "Elegí el modelo o escribí cuál es."), input, async (tx, d) => {
    const data = { ...d, variant: d.service === "bateria" ? d.variant : null };
    const [row] = await tx`insert into public.repair_orders ${tx(data)} returning id`;
    return { to: `/admin/reparaciones/${row!.id}` };
  });
export const updateRepair = async (input: FormData) =>
  staffAction(z.object({ id: uuid, status: oneOf(REPAIR_STATUS_LABEL), approved: checkbox, ...repairFields })
    .refine((d) => !["en-reparacion", "control-de-calidad", "listo-para-retirar", "entregado"].includes(d.status) || (d.approved && d.price_usd !== null),
      "Para avanzar hace falta un presupuesto (0 si es sin cargo) y que el cliente lo haya aprobado.")
    .refine((d) => d.service !== "bateria" || d.status !== "en-reparacion" || d.variant, "Elegí si la batería va con flex o sin flex."), input, async (tx, { id, approved, ...d }) => {
    await tx`update public.repair_orders set ${tx({ ...d, variant: d.service === "bateria" ? d.variant : null })},
      approved_on = case when ${approved} then coalesce(approved_on, private.today()) end,
      delivered_on = case when ${d.status === "entregado"} then coalesce(delivered_on, private.today()) end where id = ${id}`;
  });
export const saveRepairCost = async (input: FormData) =>
  staffAction(z.object({ order_id: uuid, cost_usd: money("el costo") }), input, async (tx, d) => {
    await tx`insert into public.repair_internal ${tx(d)} on conflict (order_id) do update set cost_usd = excluded.cost_usd`;
  }, "admin");

// ---------- Configuración ----------
export const saveBusiness = async (input: FormData) =>
  staffAction(z.object({
    name: required("el nombre", 60), instagram: required("el usuario de Instagram", 80).pipe(instagramSchema),
    whatsapp: z.preprocess((v) => blankToNull(typeof v === "string" ? v.replace(/\D/g, "") : v), z.string().regex(/^549\d{10}$/, "WhatsApp: 549 + código de área + número, sin 0 ni 15.").nullable()),
    area: text(80), locality: text(80), address: text(160), maps_url: z.preprocess(blankToNull, z.url({ protocol: /^https$/, error: "El mapa tiene que ser un enlace https." }).nullish()).transform((v) => v ?? null),
    stock_max_age_hours: z.coerce.number().int().min(1).max(720),
  }), input, async (tx, d) => { await tx`update public.business_settings set ${tx(d)}`; }, "admin");
export const saveQuoteRules = async (input: FormData) =>
  staffAction(z.object({ auto_quote: checkbox, trade_battery_min: optionalInt(1, 100, "La batería va de 1 a 100.") })
    .refine((d) => !d.auto_quote || d.trade_battery_min !== null, "Para cotizar solo, definí desde qué batería se descuenta el cambio."), input,
    async (tx, d) => { await tx`update public.business_settings set ${tx(d)}`; }, "admin");
export const saveTradeValue = async (input: FormData) =>
  staffAction(z.object({ model_id: model, storage_gb: z.coerce.number("Elegí la capacidad.").int(), value_usd: money("el valor"), valid_until: day("la vigencia") })
    .refine((d) => getModel(d.model_id)?.storagesGb.includes(d.storage_gb), "Ese modelo no existe con esa capacidad."), input,
    async (tx, d) => { await tx`insert into public.trade_values ${tx(d)} on conflict (model_id, storage_gb) do update set value_usd = excluded.value_usd, valid_until = excluded.valid_until`; }, "admin");
export const saveDeduction = async (input: FormData) =>
  staffAction(z.object({ concept: z.enum(DEDUCTIONS), model_id: z.preprocess(blankToNull, model.nullish()).transform((v) => v ?? null), amount_usd: money("el importe"), valid_until: day("la vigencia") }), input,
    async (tx, d) => { await tx`insert into public.trade_deductions ${tx(d)} on conflict (concept, model_id) do update set amount_usd = excluded.amount_usd, valid_until = excluded.valid_until`; }, "admin");
export const saveRepairPrice = async (input: FormData) =>
  staffAction(z.object({ service: oneOf(SERVICE_LABEL), variant: repairFields.variant, model_id: model, price_usd: money("el precio"), valid_until: day("la vigencia") })
    .refine((d) => (d.service === "bateria") === (d.variant !== null), "La variante con o sin flex es obligatoria en baterías, y solo ahí."), input,
    async (tx, d) => { await tx`insert into public.repair_prices ${tx(d)} on conflict (service, variant, model_id) do update set price_usd = excluded.price_usd, valid_until = excluded.valid_until`; }, "admin");
export const createUser = async (input: FormData) =>
  staffAction(z.object({ name: required("el nombre", 80), email: z.email("Revisá el correo.").max(200), role: oneOf(ROLE_LABEL), password: z.string().min(MIN_PASSWORD, `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`).max(200) }), input,
    async (tx, d) => { await tx`select public.create_user(${d.name}, ${d.email}, ${d.role}, ${await hashPassword(d.password)})`; }, "admin");
export const setUserActive = async (input: FormData) =>
  staffAction(z.object({ id: uuid, active: z.enum(["si", "no"]) }), input, async (tx, d) => {
    await tx`update public.profiles set active = ${d.active === "si"} where id = ${d.id}`;
  }, "admin");

/** Filas de tablas de apoyo: se borran de verdad y quedan en la auditoría. */
const REMOVABLE = {
  gasto: ["expenses", "id"], costo: ["unit_costs", "id"], foto: ["product_photos", "id"], horario: ["availability", "id"], dia: ["blocked_days", "day"],
  toma: ["trade_values", "id"], descuento: ["trade_deductions", "id"], precio: ["repair_prices", "id"],
} as const;
export const removeRow = async (input: FormData) =>
  staffAction(z.object({ what: z.enum(Object.keys(REMOVABLE) as (keyof typeof REMOVABLE)[]), id: z.string().max(40) }), input, async (tx, d) => {
    const [table, column] = REMOVABLE[d.what];
    await tx`delete from ${tx(`public.${table}`)} where ${tx(column)}::text = ${d.id}`;
    return { message: "Eliminado." };
  }, "admin");
