"use server";

import { formatDay, isDay, today } from "@/domain/dates";
import { FACTORS, VERDICTS } from "@/domain/opportunity";
import { CURRENCY_LABEL, estimateDelivery, ORDER_STATUS_LABEL } from "@/domain/orders";
import { RULE_KINDS } from "@/domain/pricing";
import { CONDITIONS } from "@/domain/product";
import { missingFields, type ParseOptions } from "@/domain/supplier-list";
import * as z from "@/domain/zod";
import { createImport, deliveryPolicy, getImport, importText, insertItems, listSuppliers, MODE_LABEL, preselect, profileOf, SCOPE_LABEL, STAR_LABEL, supplySettings, type Supplier } from "@/repositories/supply";
import type { Tx } from "@/repositories/db";
import { blankToNull, checkbox, day, model, money, oneOf, optionalDay, optionalInt, optionalMoney, optionalUuid, required, text, uuid } from "@/services/fields";
import { staffAction } from "@/services/staff-action";
import { interpret, readListFile, reviewItems } from "@/services/supply";

const problem = (message: string) => Object.assign(new Error(message), { code: "P0001" });
const endOfDay = (d: string) => `${d}T23:59:59-03:00`;
const words = (v: string | null) => [...new Set((v ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean))].slice(0, 20);
const optionalModel = z.preprocess(blankToNull, model.nullish()).transform((v) => v ?? null);
const condition = z.preprocess(blankToNull, z.enum(CONDITIONS).nullish()).transform((v) => v ?? null);
const currency = z.preprocess(blankToNull, z.enum(["USD", "ARS"]).nullish()).transform((v) => v ?? null);

const optionsFor = async (tx: Tx, supplier: Supplier, starSource: ParseOptions["starSource"], arsRate: number | null): Promise<ParseOptions> =>
  ({ profile: profileOf(supplier), ownerMarkers: (await supplySettings(tx)).owner_markers, starSource, arsRate });

// ---------- Importador ----------
export const importList = async (input: FormData) =>
  staffAction(z.object({
    supplier_id: uuid, list: z.string().max(200_000, "El texto es demasiado largo: partilo en dos."), file: z.instanceof(File).refine((f) => f.size <= 3_500_000, "El archivo no puede superar los 3,5 MB."),
    scope: oneOf(SCOPE_LABEL), mode: oneOf(MODE_LABEL), star_source: oneOf(STAR_LABEL), listed_on: day("la fecha de la lista"), valid_until: day("la vigencia"), ars_rate: optionalMoney("el tipo de cambio"),
  }).refine((d) => (d.list.trim() !== "") !== d.file.size > 0, "Pegá la lista o elegí un archivo: una de las dos cosas.")
    .refine((d) => d.valid_until >= today() && d.valid_until >= d.listed_on, "La vigencia no puede ser anterior a hoy ni a la fecha de la lista.")
    .refine((d) => d.listed_on <= today(), "La fecha de la lista no puede ser futura."), input, async (tx, d, user) => {
    const supplier = (await listSuppliers(tx)).find((s) => s.id === d.supplier_id);
    if (!supplier) throw problem("ese proveedor ya no existe");
    const read = d.file.size > 0 ? await readListFile(d.file) : { source: "texto" as const, text: d.list, bytes: null };
    if (read.text.length > 400_000) throw problem("la lista es demasiado larga: partila en dos");
    const { items, skipped } = interpret(read.source, read.text, await optionsFor(tx, supplier, d.star_source, d.ars_rate || null));
    if (items.length === 0) throw problem("no encontramos ningún iPhone con precio en esa lista");
    const [repeated] = await tx`select id from public.supplier_imports where supplier_id = ${d.supplier_id} and raw_hash = md5(${read.text}) and listed_on = ${d.listed_on} and status in ('borrador', 'aplicada')`;
    if (repeated) throw problem("esa lista ya está cargada con esa fecha");
    const id = await createImport(tx, user.id, {
      supplier_id: d.supplier_id, source: read.source, filename: d.file.size > 0 ? d.file.name.slice(0, 160) : null, scope: d.scope, mode: d.mode, star_source: d.star_source, raw_text: read.text, raw_file: read.source === "xlsx" ? read.bytes : null,
      ars_rate: d.ars_rate || null, listed_on: d.listed_on, valid_until: endOfDay(d.valid_until), skipped_lines: skipped,
    }, items);
    return { to: `/admin/listas/${id}` };
  }, "admin");

const draft = async (tx: Tx, id: string) => {
  const list = await getImport(tx, id);
  if (!list || list.status !== "borrador") throw problem("esta lista ya se procesó");
  return list;
};
/** Vuelve a leer el original con el perfil actual del proveedor. Descarta lo corregido a mano. */
export const reinterpret = async (input: FormData) =>
  staffAction(z.object({ id: uuid }), input, async (tx, d) => {
    const list = await draft(tx, d.id);
    const supplier = (await listSuppliers(tx)).find((s) => s.id === list.supplier_id)!;
    const { items, skipped } = interpret(list.source, await importText(tx, d.id), await optionsFor(tx, supplier, list.star_source, list.ars_rate));
    await tx`delete from public.import_items where import_id = ${d.id}`;
    await tx`update public.supplier_imports set skipped_lines = ${skipped} where id = ${d.id}`;
    await insertItems(tx, d.id, items);
    return { message: "Lista leída de nuevo." };
  }, "admin");

const ITEM_ACTIONS = { favorito: "", seleccionar: "", quitar: "", descartar: "", aprobar: "", misma: "", otra: "" };
export const itemAction = async (input: FormData) =>
  staffAction(z.object({ id: z.coerce.number().int(), import_id: uuid, what: oneOf(ITEM_ACTIONS), reason: text(120) }), input, async (tx, d) => {
    await draft(tx, d.import_id);
    const at = tx`where id = ${d.id} and import_id = ${d.import_id}`;
    if (d.what === "favorito") await tx`update public.import_items set favorite = not favorite ${at}`;
    else if (d.what === "descartar") await tx`update public.import_items set selection = 'descartado', discard_reason = ${d.reason} ${at}`;
    else if (d.what === "aprobar") await tx`update public.import_items set reviewed = true ${at}`;
    else if (d.what === "misma" || d.what === "otra") await resolveMatch(tx, d.import_id, d.what, d.id);
    else await tx`update public.import_items set selection = ${d.what === "seleccionar" ? "seleccionado" : "pendiente"}, discard_reason = null ${at}`;
    return { message: "Listo." };
  }, "admin");
async function resolveMatch(tx: Tx, importId: string, what: "misma" | "otra", id: number | null) {
  await tx`update public.import_items set match_kind = ${what === "misma" ? "misma" : "nueva"}, match_reviewed = true, match_offer_id = case when ${what === "misma"} then match_offer_id end
    where import_id = ${importId} and match_kind = 'dudosa' ${id === null ? tx`` : tx`and id = ${id}`}`;
  await preselect(tx, importId);
}

export const bulkAction = async (input: FormData) =>
  staffAction(z.object({ import_id: uuid, what: z.enum(["favoritos", "puntaje", "ninguno", "misma", "otra"]), score: optionalInt(0, 100, "El puntaje va de 0 a 100.") }), input, async (tx, d) => {
    const list = await draft(tx, d.import_id);
    if (d.what === "misma" || d.what === "otra") {
      await resolveMatch(tx, d.import_id, d.what, null);
      return { message: "Listo." };
    }
    if (d.what === "ninguno") {
      await tx`update public.import_items set selection = 'pendiente' where import_id = ${d.import_id} and selection = 'seleccionado'`;
      return { message: "Quedó todo sin seleccionar." };
    }
    if (d.what === "puntaje" && d.score === null) throw problem("poné desde qué puntaje");
    const { items } = await reviewItems(tx, list);
    const ids = items.filter((i) => i.selection === "pendiente" && i.listed && i.match_kind !== "repetida" && (d.what === "favoritos" ? i.favorite : i.score.score !== null && i.score.score >= d.score!)).map((i) => i.id);
    if (ids.length > 0) await tx`update public.import_items set selection = 'seleccionado' where id in ${tx(ids)}`;
    return { message: ids.length === 1 ? "1 equipo seleccionado." : `${ids.length} equipos seleccionados.` };
  }, "admin");

export const saveItem = async (input: FormData) =>
  staffAction(z.object({
    id: z.coerce.number().int(), import_id: uuid, model_id: optionalModel, storage_gb: optionalInt(1, 4096, "Revisá la capacidad."), color: text(40), condition, battery_pct: optionalInt(1, 100, "La batería va de 1 a 100."),
    cosmetic: text(200), repairs: text(300), supplier_ref: text(60), cost: optionalMoney("el costo"), currency, price_usd: optionalMoney("el precio de venta"),
  }), input, async (tx, { id, import_id, ...d }) => {
    const list = await draft(tx, import_id);
    if (d.cost && !d.currency) throw problem("elegí si el costo está en dólares o en pesos");
    if (d.cost && d.currency === "ARS" && !list.ars_rate) throw problem("esta lista no tiene tipo de cambio: cargá el costo en dólares");
    const cost_usd = !d.cost ? null : d.currency === "ARS" ? Math.round((d.cost / list.ars_rate!) * 100) / 100 : d.cost;
    const issues = missingFields({ modelId: d.model_id, storageGb: d.storage_gb, color: d.color, condition: d.condition, batteryPct: d.battery_pct, costUsd: cost_usd });
    await tx`update public.import_items set ${tx({ ...d, cost: d.cost || null, price_usd: d.price_usd || null, cost_usd, reviewed: issues.length === 0 })}, issues = ${issues} where id = ${id} and import_id = ${import_id}`;
    await tx`select public.match_import(${import_id})`;
    return { message: issues.length === 0 ? "Guardado y revisado." : `Guardado. Todavía: ${issues.join(", ").toLowerCase()}.` };
  }, "admin");

export const setImportDates = async (input: FormData) =>
  staffAction(z.object({ id: uuid, valid_until: day("la vigencia"), scope: oneOf(SCOPE_LABEL) }).refine((d) => d.valid_until >= today(), "La vigencia no puede ser anterior a hoy."), input, async (tx, d) => {
    await draft(tx, d.id);
    await tx`update public.supplier_imports set valid_until = ${endOfDay(d.valid_until)}, scope = ${d.scope} where id = ${d.id}`;
  }, "admin");
export const discardImport = async (input: FormData) =>
  staffAction(z.object({ id: uuid }), input, async (tx, d) => {
    await draft(tx, d.id);
    await tx`update public.supplier_imports set status = 'descartada' where id = ${d.id}`;
    return { to: "/admin/listas" };
  }, "admin");

export const applyImport = async (input: FormData) =>
  staffAction(z.object({ id: uuid, low_margin: checkbox }), input, async (tx, d) => {
    const list = await draft(tx, d.id);
    const { items } = await reviewItems(tx, list);
    const chosen = items.filter((i) => i.selection === "seleccionado");
    const incomplete = chosen.filter((i) => missingFields({ modelId: i.model_id, storageGb: i.storage_gb, color: i.color, condition: i.condition, batteryPct: i.battery_pct, costUsd: i.cost_usd }).length > 0);
    if (incomplete.length > 0) throw problem(`hay ${incomplete.length} seleccionados con datos incompletos: están en «Para revisar»`);
    const low = chosen.filter((i) => i.belowMin).length;
    if (low > 0 && !d.low_margin) throw problem(`${low} de los seleccionados quedan por debajo del margen mínimo o a pérdida: corregilos o marcá que los aprobás igual`);
    // El precio aprobado queda escrito en la fila: es el que se vio en pantalla, no uno recalculado después.
    for (const i of chosen) if (i.price !== null && i.price_usd !== i.price) await tx`update public.import_items set price_usd = ${i.price} where id = ${i.id}`;
    const scores = Object.fromEntries(items.filter((i) => i.score.score !== null).map((i) => [i.id, i.score.score]));
    const [{ r }] = (await tx`select public.apply_import(${d.id}, ${tx.json(scores as never)}) as r`) as unknown as [{ r: { nuevas: number; actualizadas: number; publicadas: number; ausentes: number } }];
    return { message: `Listo: ${r.publicadas} en la web, ${r.nuevas} ofertas nuevas, ${r.actualizadas} actualizadas y ${r.ausentes} que ya no aparecen.` };
  }, "admin");
export const undoImport = async (input: FormData) =>
  staffAction(z.object({ id: uuid }), input, async (tx, d) => {
    await tx`select public.undo_import(${d.id})`;
    return { message: "Importación deshecha." };
  }, "admin");

// ---------- Ofertas ----------
export const offerAction = async (input: FormData) =>
  staffAction(z.object({ id: uuid, what: z.enum(["publicar", "retirar", "confirmar", "agotar", "favorito"]), price: optionalMoney("el precio"), valid_until: optionalDay("la vigencia") }), input, async (tx, d) => {
    await tx`select public.update_offer(${d.id}, ${d.what}, ${d.price || null}, ${d.valid_until && endOfDay(d.valid_until)})`;
    return { message: { publicar: "Publicado por encargo.", retirar: "Retirado de la web.", confirmar: "Confirmada.", agotar: "Marcada como agotada.", favorito: "Listo." }[d.what] };
  }, "admin");
export const acquireOffer = async (input: FormData) =>
  staffAction(z.object({ id: uuid, cost: money("el costo"), acquired_on: day("la fecha") }), input, async (tx, d) => {
    const [row] = await tx`select public.acquire_offer(${d.id}, ${d.cost}, ${d.acquired_on}) as id`;
    return { to: `/admin/inventario/${row!.id}` };
  }, "admin");

// ---------- Ajustes ----------
const aliasLines = z.string().max(4000).transform((v, ctx) => {
  const out: Record<string, string> = {};
  for (const line of v.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const [from, to, ...rest] = line.split("=").map((x) => x.trim());
    if (!from || !to || rest.length > 0) { ctx.addIssue({ code: "custom", message: `Diccionario: «${line.slice(0, 40)}» tiene que ser «como lo escribe = qué significa».` }); return z.NEVER; }
    out[from] = to;
  }
  return out;
});
export const saveSupplier = async (input: FormData) =>
  staffAction(z.object({
    id: optionalUuid, name: required("el nombre", 80), default_currency: currency, default_condition: condition, reliability: optionalInt(1, 5, "La confiabilidad va de 1 a 5."), markers: text(200), aliases: aliasLines, notes: text(500), active: checkbox,
  }), input, async (tx, { id, markers, aliases, ...d }) => {
    if (id) await tx`update public.suppliers set ${tx(d)}, markers = ${words(markers)}, aliases = ${tx.json(aliases)} where id = ${id}`;
    else await tx`insert into public.suppliers (name, default_currency, default_condition, reliability, notes, markers, aliases) values (${d.name}, ${d.default_currency}, ${d.default_condition}, ${d.reliability}, ${d.notes}, ${words(markers)}, ${tx.json(aliases)})`;
  }, "admin");
export const saveCriterion = async (input: FormData) =>
  staffAction(z.object({
    explanation: required("la explicación", 600).min(5, "Contá un poco más por qué."), verdict: oneOf(VERDICTS), model_id: optionalModel, condition, color: text(40), min_storage: optionalInt(1, 4096, "Revisá la capacidad."),
    min_battery: optionalInt(1, 100, "La batería va de 1 a 100."), max_battery: optionalInt(1, 100, "La batería va de 1 a 100."), max_cost: optionalMoney("el costo máximo"), min_margin_pct: optionalInt(0, 99, "El margen va de 0 a 99."),
    repairs: z.preprocess(blankToNull, z.enum(["con", "sin"]).nullish()).transform((v) => v ?? null),
  }).refine((d) => d.min_battery === null || d.max_battery === null || d.min_battery <= d.max_battery, "La batería mínima no puede superar la máxima."), input, async (tx, d) => {
    await tx`insert into public.buying_criteria ${tx({ ...d, max_cost: d.max_cost || null })}`;
    return { message: "Aprendido. Ya cuenta en los puntajes." };
  }, "admin");
export const addPriceRule = async (input: FormData) =>
  staffAction(z.object({ kind: oneOf(RULE_KINDS), value: money("el valor"), condition, model_id: optionalModel, supplier_id: optionalUuid, cost_from: optionalMoney("el costo desde"), cost_to: optionalMoney("el costo hasta") })
    .refine((d) => d.value > 0, "El valor tiene que ser mayor que cero.")
    .refine((d) => d.kind !== "margen" || d.value < 100, "Un margen sobre el precio final no puede llegar al 100%.")
    .refine((d) => d.cost_to === null || d.cost_to > (d.cost_from ?? 0), "El costo hasta tiene que ser mayor que el costo desde."), input, async (tx, d) => { await tx`insert into public.price_rules ${tx(d)}`; }, "admin");
export const saveSupplySettings = async (input: FormData) =>
  staffAction(z.object({
    owner_markers: text(200), extra_cost_usd: money("los costos adicionales"), round_to: z.coerce.number().refine((n) => [1, 5, 10, 50].includes(n), "Elegí un redondeo."), min_margin_pct: z.preprocess(blankToNull, z.coerce.number("Revisá el margen mínimo.").min(0).max(99).nullish()).transform((v) => v ?? null),
    ...Object.fromEntries(Object.keys(FACTORS).map((f) => [`w_${f}`, z.coerce.number().int().min(0).max(5)])),
  }), input, async (tx, d) => {
    const weights = Object.fromEntries(Object.keys(FACTORS).map((f) => [f, Number((d as Record<string, unknown>)[`w_${f}`])]));
    await tx`update public.supply_settings set owner_markers = ${words(d.owner_markers)}, extra_cost_usd = ${d.extra_cost_usd}, round_to = ${d.round_to}, min_margin_pct = ${d.min_margin_pct}, weights = ${tx.json(weights)}`;
  }, "admin");
export const saveDelivery = async (input: FormData) => {
  const days = input.getAll("weekday").map(Number);
  return staffAction(z.object({ order_cutoff: z.preprocess(blankToNull, z.string().regex(/^\d{2}:\d{2}$/, "Revisá la hora.").nullish()).transform((v) => v ?? null) }), input, async (tx, d) => {
    await tx`update public.business_settings set order_cutoff = ${d.order_cutoff}, order_weekdays = ${days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)}`;
  }, "admin");
};

// ---------- Encargos ----------
export const createOrder = async (input: FormData) =>
  staffAction(z.object({ offer_id: optionalUuid, product_id: optionalUuid, lead_id: uuid, price: money("el precio acordado") }).refine((d) => d.offer_id ?? d.product_id, "Elegí el equipo."), input, async (tx, d) => {
    const [row] = await tx`select public.create_order(${d.offer_id}, ${d.product_id}, ${d.lead_id}, ${d.price}) as id`;
    return { to: `/admin/encargos/${row!.id}` };
  });
export const advanceOrder = async (input: FormData) =>
  staffAction(z.object({
    id: uuid, status: oneOf(ORDER_STATUS_LABEL), note: text(300), estimated_on: optionalDay("la entrega estimada"),
    amount: optionalMoney("el importe de la seña"), currency: z.preprocess(blankToNull, oneOf(CURRENCY_LABEL).nullish()), usd: optionalMoney("el equivalente en dólares"), evidence: text(300),
    credited_day: optionalDay("la fecha de acreditación"), credited_time: z.preprocess(blankToNull, z.string().regex(/^\d{2}:\d{2}$/, "Revisá la hora.").nullish()), verified: checkbox,
  }).refine((d) => d.status !== "sena-acreditada" || (d.amount && d.currency && (d.currency !== "ARS" || d.usd) && d.evidence && isDay(d.credited_day) && d.credited_time), "De la seña faltan importe, equivalente en dólares, fecha, hora o cómo se verificó.")
    .refine((d) => d.status !== "sena-acreditada" || d.verified, "Un comprobante enviado no alcanza: confirmá que viste la plata acreditada."), input, async (tx, d) => {
    const base = { status: d.status, note: d.note, ...(d.estimated_on ? { estimated_on: d.estimated_on } : {}) };
    if (d.status !== "sena-acreditada") {
      await tx`select public.advance_order(${d.id}, ${tx.json(base)})`;
      return { message: `${ORDER_STATUS_LABEL[d.status]}.` };
    }
    const at = new Date(`${d.credited_day}T${d.credited_time}:00-03:00`);
    const estimate = d.estimated_on ? { day: d.estimated_on, when: "" } : estimateDelivery(at, await deliveryPolicy(tx));
    await tx`select public.advance_order(${d.id}, ${tx.json({ ...base, amount: d.amount, currency: d.currency!, usd: d.currency === "ARS" ? d.usd : (d.usd ?? d.amount), evidence: d.evidence, credited_at: at.toISOString(), estimated_on: estimate?.day ?? null })})`;
    return { message: estimate ? `Seña acreditada. Entrega estimada: ${formatDay(estimate.day)} ${estimate.when}`.trim() + "." : "Seña acreditada. Sin fecha estimada: falta configurar el horario de corte o ese día no se trabaja." };
  });
