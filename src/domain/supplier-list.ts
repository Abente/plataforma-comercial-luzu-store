import { getModel } from "./iphone-models";
import type { Condition } from "./product";

/**
 * Lee listas de proveedores: texto de WhatsApp o tablas. Es determinístico y trata el contenido solo como datos.
 * Regla de oro: lo que no se entiende queda vacío y marcado para revisar. Nunca se completa ni se supone a favor.
 */
export type Currency = "USD" | "ARS";
export interface SupplierProfile {
  /** Moneda de sus precios cuando escribe solo "$" o un número. */
  defaultCurrency: Currency | null;
  defaultCondition: Condition | null;
  /** Cómo escribe él → cómo lo entendemos nosotros. Sirve para palabras y para encabezados de tablas. */
  aliases: Record<string, string>;
  /** Símbolos que el proveedor usa como adorno: no son una elección del dueño. */
  markers: string[];
}
export interface ParseOptions {
  profile: SupplierProfile;
  ownerMarkers: string[];
  /** Quién puso las marcas de esta lista. */
  starSource: "propias" | "proveedor" | "ninguna";
  /** Pesos por dólar. Sin él, un precio en pesos queda para revisar. */
  arsRate: number | null;
}
export type FieldName = "model" | "storage" | "color" | "condition" | "battery" | "cost";
export interface ParsedItem {
  raw: string;
  supplierRef: string | null;
  modelId: string | null;
  storageGb: number | null;
  color: string | null;
  condition: Condition | null;
  batteryPct: number | null;
  cosmetic: string | null;
  repairs: string | null;
  notes: string | null;
  cost: number | null;
  currency: Currency | null;
  costUsd: number | null;
  listed: boolean;
  supplierStar: boolean;
  favorite: boolean;
  confidence: Partial<Record<FieldName, number>>;
  issues: string[];
}
export interface ParsedList { items: ParsedItem[]; skipped: string[] }

export const REVIEW_BELOW = 80;
export const MAX_ITEMS = 600;

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (list: string) => new RegExp(`(?<![a-z0-9])(?:${list})(?![a-z0-9])`);

/** Toma el primer texto que coincide y lo saca de la línea: lo leído una vez no se vuelve a interpretar. */
class Line {
  constructor(public text: string) {}
  take(re: RegExp): RegExpExecArray | null {
    const m = re.exec(this.text);
    if (m) this.text = `${this.text.slice(0, m.index)} \u0001 ${this.text.slice(m.index + m[0].length)}`;
    return m;
  }
  has = (re: RegExp) => re.test(this.text);
}

const VARIANT = "pro\\s*max|promax|pm|pro|plus|mini|e|air";
const SUFFIX: Record<string, string> = { promax: "-pro-max", pm: "-pro-max", pro: "-pro", plus: "-plus", mini: "-mini", e: "e", air: "-air" };

function readModel(line: Line, atStart: boolean): { id: string | null; confidence: number; seen: string } | null {
  let m = line.take(/(?<![a-z0-9])(?:(?:iphone|iph|ip)\s*)?se\s*(?:\(?\s*(2020|2022|2da|3ra|2|3)(?:\s*gen(?:eracion)?)?\)?)?(?![a-z0-9])/);
  if (m) {
    const id = m[1] ? (/^(2020|2|2da)$/.test(m[1]) ? "iphone-se-2" : "iphone-se-3") : null;
    return { id, confidence: id ? 90 : 0, seen: m[0].trim() };
  }
  if ((m = line.take(/(?<![a-z0-9])(?:iphone|iph|ip)\s*air(?![a-z0-9])/))) return { id: "iphone-air", confidence: 95, seen: m[0].trim() };
  m = line.take(new RegExp(`(?<![a-z0-9])(iphone|iph|ip|i)\\s*-?\\s*(\\d{1,2}|x[sr]?)\\s*(${VARIANT})?(?![a-z0-9%])`))
    ?? line.take(new RegExp(`(?<![a-z0-9.,$])()(1[1-9])\\s*(${VARIANT})(?![a-z0-9%])`))
    ?? (atStart ? line.take(/^[^a-z0-9$]*()(1[1-9])()(?=\s+(?:\d{2,4}|[12])\s*(?:gb|g|tb|t)?(?![a-z0-9%.,]))/) : null);
  // "XR 64" o "8 Plus": un modelo que no trabajamos. Se reconoce para no confundirlo con el del renglón de arriba.
  const old = m ? null : line.take(/^[^a-z0-9$]*(x[sr]?(?:\s*max)?|[678]\s*plus|[678](?=\s+(?:64|128|256)))(?![a-z0-9%.,])/);
  if (old) return { id: null, confidence: 0, seen: old[1]! };
  if (!m) return null;
  const variant = (m[3] ?? "").replace(/\s/g, "");
  const id = m[2] === "17" && variant === "air" ? "iphone-air" : `iphone-${m[2]}${SUFFIX[variant] ?? ""}`;
  return { id: getModel(id) ? id : null, confidence: m[1] ? 95 : variant ? 90 : 75, seen: m[0].trim() };
}

function readStorage(line: Line, modelId: string | null): { gb: number; confidence: number } | null {
  const unit = line.take(/(?<![a-z0-9.,])(\d{1,4})\s*(gb|gigas?|g|tb|tera|t)(?![a-z0-9])/);
  if (unit) {
    const gb = Number(unit[1]) * (unit[2]!.startsWith("t") ? 1024 : 1);
    return { gb, confidence: 95 };
  }
  const bare = line.take(/(?<![a-z0-9.,$])(?<!(?:usd|u\$s|u\$d|us\$|\$|ars)\s*)(64|128|256|512|1024)(?![a-z0-9%.,])/);
  return bare && (!modelId || getModel(modelId)?.storagesGb.includes(Number(bare[1]))) ? { gb: Number(bare[1]), confidence: 85 } : null;
}

/** "1.250" son mil doscientos cincuenta; "450,50" son cuatrocientos cincuenta con cincuenta. */
export function readNumber(raw: string): number | null {
  const s = raw.replace(/\s/g, "");
  const normal = /^[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/.test(s) ? s.replace(/[.,]/g, "")
    : /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(s) ? s.replace(/,/g, "")
    : s.replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(normal) && Number(normal) > 0 ? Number(normal) : null;
}

const USD = "usdt?|u\\s?\\$\\s?[sd]|us\\$|dolares|dlrs|dls";
const ARS = "ars|pesos";
const NUMBER = "\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?";
function readPrice(line: Line, fallback: Currency | null): { cost: number; currency: Currency | null; confidence: number } | null {
  const make = (raw: string, currency: Currency | null, confidence: number) => {
    const cost = readNumber(raw);
    return cost === null ? null : { cost, currency, confidence };
  };
  const explicit = line.take(new RegExp(`(?<![a-z])(${USD}|${ARS})\\s*[:=]?\\s*(${NUMBER})(?![\\d%])`)) ?? null;
  if (explicit) return make(explicit[2]!, new RegExp(`^(?:${ARS})`).test(explicit[1]!) ? "ARS" : "USD", 97);
  const after = line.take(new RegExp(`(?<![\\d.,])\\$?\\s*(${NUMBER})\\s*(${USD}|${ARS})(?![a-z])`));
  if (after) return make(after[1]!, new RegExp(`^(?:${ARS})`).test(after[2]!) ? "ARS" : "USD", 97);
  const sign = line.take(new RegExp(`\\$\\s*(${NUMBER})(?![\\d%])`));
  if (sign) return make(sign[1]!, fallback, fallback ? 88 : 60);
  // Un número suelto al final suele ser el precio, pero solo se propone.
  const bare = line.take(/(?<![\d.,/])(\d{3,4}|\d{1,3}[.,]\d{3})(?:\s|\u0001|[^\p{L}\p{N}%])*$/u);
  return bare ? make(bare[1]!, fallback, 60) : null;
}

function readBattery(line: Line): { pct: number; confidence: number } | null {
  const m = line.take(/(?:(?:bateria|bat|bater|bh|cond(?:icion)?|salud)\.?\s*(?:al|de|:)?\s*)?(?<![\d.,])(\d{2,3})\s*%/) ?? line.take(/(?<![a-z])(?:bateria|bat|bh|salud|\u{1f50b})\.?\s*(?:al|de|:)?\s*(\d{2,3})(?!\d)/u);
  if (!m) return null;
  const pct = Number(m[1]);
  return pct >= 1 && pct <= 100 ? { pct, confidence: 95 } : { pct: 0, confidence: 0 };
}

const COLORS: [string, string][] = [
  ["titanio natural|natural titanium", "Titanio natural"], ["titanio negro|black titanium", "Titanio negro"], ["titanio blanco|white titanium", "Titanio blanco"],
  ["titanio azul|blue titanium", "Titanio azul"], ["titanio (?:del )?desierto|desert titanium|desierto|desert", "Titanio desierto"],
  ["negro espacial|space black", "Negro espacial"], ["gris espacial|space gray|space grey", "Gris espacial"], ["azul sierra|sierra blue|sierra", "Azul sierra"], ["azul pacifico|pacific blue", "Azul pacífico"],
  ["azul profundo|deep blue", "Azul profundo"], ["azul neblina|mist blue", "Azul neblina"], ["naranja cosmico|cosmic orange", "Naranja cósmico"], ["verde alpino|alpine green", "Verde alpino"], ["verde noche|midnight green", "Verde noche"],
  ["ultramarino|ultramarine", "Ultramarino"], ["medianoche|midnight", "Medianoche"], ["blanco estelar|estelar|starlight", "Blanco estelar"], ["grafito|graphite", "Grafito"], ["natural", "Natural"],
  ["negro|black|blk", "Negro"], ["blanco|white", "Blanco"], ["azul|blue|celeste", "Azul"], ["verde|green", "Verde"], ["rojo|red|product red", "Rojo"], ["rosado|rosa|pink", "Rosa"], ["amarillo|yellow", "Amarillo"],
  ["violeta|purpura|morado|lila|lavanda|purple|lavender", "Violeta"], ["dorado|oro|gold", "Dorado"], ["plateado|plata|silver", "Plata"], ["naranja|orange", "Naranja"], ["gris|gray|grey", "Gris"], ["salvia|sage", "Salvia"], ["teal|verde azulado", "Verde azulado"],
];
const COLOR_RULES = COLORS.map(([list, name]) => [word(list), name] as const);
function readColors(line: Line): string[] {
  const found: { at: number; name: string }[] = [];
  for (const [re, name] of COLOR_RULES) {
    const at = re.exec(line.text)?.index;
    if (at !== undefined && line.take(re)) found.push({ at, name });
  }
  return found.sort((a, b) => a.at - b.at).map((c) => c.name);
}

const NEW = word("nuevos?|sellados?|sealed|new|caja (?:cerrada|sellada)|0 ?km");
const USED = word("usados?|used|semi ?nuevos?|seminuevos?");
const UNCLEAR = word("cpo|reacondicionados?|refurbished|refurb|swap|open ?box|outlet|as is|exhibicion|demo");
const GONE = word("sin stock|agotados?|vendidos?|reservados?|no disponible|sold(?: out)?");
const SOON = word("por llegar|llega(?:n)?|proximo ingreso|ingresa(?:n)?|en camino|preventa|consultar(?: stock)?");
const PART = "bateria|bat|pantalla|modulo|display|camaras?|tapa|vidrio|flex|pin|carcasa|parlante|repuestos?";
const REPAIR = new RegExp(`(?<![a-z])(?:(?:${PART})\\s+){0,2}(?:cambiad[ao]s?|reemplazad[ao]s?|reparad[ao]s?|generic[ao]s?|no original|alternativ[ao]|incell)(?:\\s+(?:${PART}))?(?![a-z])|(?<![a-z])(?:sin (?:face ?id|touch ?id|true ?tone)|no (?:anda|funciona|tiene) (?:el |la )?[a-z]+(?: id)?|mensaje de (?:pieza|bateria|pantalla))(?![a-z])`);
const COSMETIC = /(?<![a-z0-9])(?:grado\s*[abc][+-]?|(?:como nuevo|impecable|excelente|muy buen estado|buen estado|detalles?(?: de uso| leves?| minimos?| en [a-z ]+)?|marcas?(?: de uso| leves?)?|rayones?|golpes?(?: en [a-z ]+)?|astillad[ao]|10\/10|9\/10|8\/10))(?![a-z0-9])/;
const REF = /(?<![a-z0-9])(?:cod(?:igo)?|ref|id|sku)\s*[.:#]\s*([a-z0-9-]{2,30})|(?<!\S)#([a-z0-9-]{2,30})/;
const PHONE = /(?<![\d$.,])(?:\+?54\s*)?(?:9\s*)?(?:\(?0?11\)?|\(?0?[23]\d{2,3}\)?)[\s-]*(?:15[\s-]*)?\d{3,4}[\s-]\d{4}(?!\d)/;
const OTHER_PRODUCT = word("ipad|macbook|mac|airpods?|watch|samsung|galaxy|xiaomi|redmi|motorola|moto|cargador(?:es)?|fundas?|cables?|playstation|ps5|notebook");

const hasMarker = (raw: string, markers: string[]) => {
  const text = plain(raw).replaceAll("\ufe0f", "");
  return markers.some((m) => {
    const marker = plain(m.trim()).replaceAll("\ufe0f", "");
    return marker !== "" && (/^[a-z0-9 ]+$/.test(marker) ? word(escape(marker)).test(text) : text.includes(marker));
  });
};

interface Context { modelId: string | null; modelSeen: string | null; modelConfidence: number; storage: { gb: number; confidence: number } | null; condition: { value: Condition | null; confidence: number } | null }
interface Loose { colors: string[]; battery: { pct: number; confidence: number } | null; cosmetic: string | null; repairs: string | null; ref: string | null; raw: string[]; marked: boolean }
const emptyLoose = (): Loose => ({ colors: [], battery: null, cosmetic: null, repairs: null, ref: null, raw: [], marked: false });

const tidy = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").replace(/\u0001/g, " ").replace(/[*_~]+/g, "").replace(/\s+/g, " ").replace(/^[\s,;.:|()/-]+|[\s,;:|()/-]+$/g, "").trim();
  return t ? t.slice(0, max) : null;
};

function applyAliases(text: string, aliases: Record<string, string>) {
  let out = text;
  for (const [from, to] of Object.entries(aliases)) {
    if (from.trim()) out = out.replace(new RegExp(`(?<![a-z0-9])${escape(plain(from.trim()))}(?![a-z0-9])`, "g"), () => ` ${plain(to)} `);
  }
  return out;
}

function readCondition(line: Line): { value: Condition | null; confidence: number } | null {
  if (line.take(UNCLEAR)) return { value: null, confidence: 0 };
  if (line.take(USED)) return { value: "usado", confidence: 95 };
  if (line.take(NEW)) return { value: "nuevo", confidence: 95 };
  return null;
}

/** Junta lo leído en filas. Lo que falta o es dudoso queda dicho en "issues". */
function build(raw: string, o: ParseOptions, d: {
  model: { id: string | null; confidence: number; seen: string | null } | null; storage: { gb: number; confidence: number } | null; color: string | null; manyColors: boolean; colorConfidence: number;
  condition: { value: Condition | null; confidence: number } | null; battery: { pct: number; confidence: number } | null; price: { cost: number; currency: Currency | null; confidence: number } | null;
  cosmetic: string | null; repairs: string | null; notes: string | null; ref: string | null; listed: boolean; soon: boolean; marked: boolean;
}): ParsedItem {
  const issues: string[] = [];
  const confidence: ParsedItem["confidence"] = {};
  const modelId = d.model?.id ?? null;
  if (modelId) confidence.model = d.model!.confidence;
  else issues.push(d.model?.seen ? `Modelo sin reconocer: «${d.model.seen}»` : "Falta el modelo");

  let storageGb = d.storage?.gb ?? null;
  if (storageGb === null) issues.push("Falta la capacidad");
  else if (modelId && !getModel(modelId)!.storagesGb.includes(storageGb)) {
    issues.push("Ese modelo no existe con esa capacidad");
    storageGb = null;
  } else confidence.storage = d.storage!.confidence;

  let condition = d.condition?.value ?? null;
  if (condition) confidence.condition = d.condition!.confidence;
  else if (d.condition) issues.push("Condición poco clara: no es nuevo ni usado a secas");
  else if (o.profile.defaultCondition) { condition = o.profile.defaultCondition; confidence.condition = 85; }
  else if (d.battery?.pct) { condition = "usado"; confidence.condition = 70; }
  else issues.push("Falta saber si es nuevo o usado");

  const batteryPct = d.battery?.pct ? d.battery.pct : null;
  if (batteryPct) confidence.battery = d.battery!.confidence;
  else if (d.battery) issues.push("Batería imposible: revisala");
  else if (condition === "usado") issues.push("Falta la batería");
  if (condition === "nuevo" && batteryPct !== null && batteryPct < 100) issues.push("Dice nuevo pero informa batería");

  if (d.manyColors) issues.push("Hay más de un color: dejá el que corresponde");
  else if (d.color) confidence.color = d.colorConfidence;
  else issues.push("Falta el color");

  let costUsd: number | null = null;
  if (!d.price) issues.push("Falta el costo");
  else {
    confidence.cost = d.price.confidence;
    const { cost, currency } = d.price;
    if (!currency) issues.push("No se sabe si el costo está en dólares o en pesos");
    else if (currency === "ARS") {
      if (o.arsRate) costUsd = Math.round((cost / o.arsRate) * 100) / 100;
      else issues.push("Costo en pesos: falta el tipo de cambio");
    } else costUsd = cost;
    // Un iPhone a USD 30 o a USD 9.000 casi siempre es otra moneda u otro número.
    if (costUsd !== null && (costUsd < 40 || costUsd > 5000)) issues.push("El costo parece equivocado");
  }
  const LABEL: Record<FieldName, string> = { model: "modelo", storage: "capacidad", color: "color", condition: "condición", battery: "batería", cost: "costo" };
  const doubtful = (Object.keys(confidence) as FieldName[]).filter((k) => confidence[k]! < REVIEW_BELOW).map((k) => LABEL[k]);
  if (doubtful.length > 0) issues.push(`Confirmá: ${doubtful.join(", ")}`);
  if (d.soon) issues.push("Dice que hay que consultar o que está por llegar");

  const profileMarker = hasMarker(raw, o.profile.markers);
  const ownerMarker = hasMarker(raw, o.ownerMarkers.filter((m) => !o.profile.markers.includes(m))) || d.marked;
  return {
    raw: raw.slice(0, 1000), supplierRef: d.ref, modelId, storageGb, color: d.manyColors ? null : d.color, condition, batteryPct,
    cosmetic: tidy(d.cosmetic, 200), repairs: tidy(d.repairs, 300), notes: tidy(d.notes, 300),
    cost: d.price?.cost ?? null, currency: d.price?.currency ?? null, costUsd, listed: d.listed,
    favorite: o.starSource === "propias" && ownerMarker, supplierStar: profileMarker || (o.starSource === "proveedor" && hasMarker(raw, o.ownerMarkers)), confidence, issues,
  };
}

export function parseText(text: string, o: ParseOptions): ParsedList {
  const items: ParsedItem[] = [];
  const skipped: string[] = [];
  const blank: Context = { modelId: null, modelSeen: null, modelConfidence: 0, storage: null, condition: null };
  let ctx = blank;
  let loose = emptyLoose();

  for (const original of text.replace(/\r/g, "").split("\n")) {
    // Encabezado de un chat exportado: "[26/12/26, 10:30] Nombre: ".
    const raw = original.replace(/[\u200e\u200f\u202a-\u202e]/g, "").replace(/^\s*\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?\s?m\.?)?\]?\s*-?\s*[^:]{1,40}:\s*/i, "").trim();
    if (!/[\p{L}\p{N}]/u.test(raw)) continue;
    const crossed = /~[^~]{4,}~/.test(raw);
    const line = new Line(applyAliases(plain(raw).replace(/[*_~`]/g, " ").replaceAll("\ufe0f", ""), o.profile.aliases).trim());
    if (line.has(OTHER_PRODUCT)) { skipped.push(raw.slice(0, 200)); ctx = blank; loose = emptyLoose(); continue; }

    line.take(PHONE);
    const refMatch = line.take(REF);
    const ref = (refMatch?.[1] ?? refMatch?.[2])?.toUpperCase() ?? loose.ref;
    const gone = Boolean(line.take(GONE)) || crossed || /[❌🚫⛔]/u.test(raw);
    const soon = line.has(SOON);
    const repairs = line.take(REPAIR)?.[0] ?? loose.repairs;
    const cosmetic = line.take(COSMETIC)?.[0] ?? loose.cosmetic;
    const condition = readCondition(line);
    const battery = readBattery(line);
    const model = readModel(line, true);
    const storage = readStorage(line, model ? model.id : ctx.modelId);
    const price = readPrice(line, o.profile.defaultCurrency);
    const colors = readColors(line);

    if (model) ctx = { modelId: model.id, modelSeen: model.seen, modelConfidence: model.confidence, storage: null, condition: ctx.condition };
    if (model && loose.raw.length > 0) loose = emptyLoose();
    const current = { ...ctx, storage: storage ?? ctx.storage };

    const aboutPhone = ctx.modelId !== null || ctx.modelSeen !== null || storage !== null || battery !== null;
    if (!price || !aboutPhone) {
      // Sin precio es un título o parte de un equipo escrito en varios renglones. Agotado, no hace falta el precio.
      if (gone && model) { loose = emptyLoose(); continue; }
      if (condition) ctx = { ...ctx, condition: { ...condition, confidence: Math.min(condition.confidence, 92) } };
      if (storage) ctx = { ...ctx, storage };
      if (colors.length > 0 || battery || ref || cosmetic || repairs) {
        loose = { colors: colors.length > 0 ? colors : loose.colors, battery: battery ?? loose.battery, cosmetic, repairs, ref: ref ?? null, raw: [...loose.raw, raw], marked: loose.marked || hasMarker(raw, o.ownerMarkers) };
      } else if (!model && !condition && !storage) skipped.push(raw.slice(0, 200));
      else if (hasMarker(raw, o.ownerMarkers)) loose = { ...loose, raw: [...loose.raw, raw], marked: true };
      continue;
    }

    const inherited = colors.length === 0;
    const palette = inherited ? loose.colors : colors;
    const mainCondition = condition ?? ctx.condition;
    // "Negro / Blanco / Azul" en un nuevo son tres ofertas. En un usado no se puede saber cuál es.
    const split = palette.length > 1 && mainCondition?.value === "nuevo";
    for (const color of split ? palette : [palette[0] ?? null]) {
      if (items.length >= MAX_ITEMS) break;
      items.push(build([...loose.raw, raw].join(" / "), o, {
        model: ctx.modelSeen || ctx.modelId ? { id: ctx.modelId, confidence: model ? ctx.modelConfidence : Math.min(ctx.modelConfidence, 90), seen: ctx.modelSeen } : null,
        storage: current.storage && (storage ? storage : { ...current.storage, confidence: Math.min(current.storage.confidence, 90) }),
        color, manyColors: palette.length > 1 && !split, colorConfidence: inherited ? 82 : 95, condition: mainCondition,
        // Lo que viene de otro renglón podría ser del equipo de arriba.
        battery: battery ?? (loose.battery && { ...loose.battery, confidence: Math.min(loose.battery.confidence, 82) }), price, cosmetic, repairs,
        notes: line.text.replace(/[^\p{L}\p{N}\s.,/+-]/gu, " "), ref: ref ?? null, listed: !gone, soon, marked: loose.marked,
      }));
    }
    loose = emptyLoose();
  }
  if (loose.raw.length > 0) skipped.push(...loose.raw.map((r) => r.slice(0, 200)));
  return { items, skipped: skipped.slice(0, 200) };
}

// ---------- Tablas ----------
type Column = "model" | "storage" | "color" | "condition" | "battery" | "cost" | "currency" | "cosmetic" | "repairs" | "ref" | "listed" | "star" | "notes";
const HEADERS: [Column, RegExp][] = [
  ["ref", word("codigo|cod|ref|referencia|sku|id|serie|imei")], ["model", word("modelo|equipo|producto|descripcion|model|articulo|detalle")], ["storage", word("capacidad|almacenamiento|gb|memoria|storage")], ["color", word("color|colour")],
  ["battery", word("bateria|bat|bh|salud|battery|% bateria")], ["cost", word("costo|precio|price|cost|valor|usd|u\\$s|importe|mayorista")], ["currency", word("moneda|currency")], ["condition", word("condicion|tipo|condition")],
  ["cosmetic", word("estetica|estado estetico|estado|grado|grade")], ["repairs", word("reparaciones|repuestos|cambios|partes")], ["listed", word("stock|disponibilidad|disponible|cantidad|cant")], ["star", word("favorito|destacado|elegido|marca|seleccion")], ["notes", word("observaciones|obs|notas|comentarios")],
];

/** El separador más usado en los primeros renglones, sin contar lo que está entre comillas. */
function findDelimiter(body: string): string {
  const count: Record<string, number> = { ";": 0, "\t": 0, ",": 0 };
  let quoted = false, start = true;
  for (let i = 0, lines = 0; i < body.length && lines < 15; i++) {
    const c = body[i]!;
    if (quoted) { if (c === '"' && body[i + 1] === '"') i++; else if (c === '"') quoted = false; continue; }
    if (c === '"' && start) quoted = true;
    else if (c in count) count[c]!++;
    else if (c === "\n") lines++;
    start = c in count || c === "\n";
  }
  return Object.keys(count).reduce((a, b) => (count[b]! > count[a]! ? b : a));
}
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\ufeff/, "");
  const delimiter = findDelimiter(body);
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (body[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length > 0) rows.push([...row, cell]);
  return rows.filter((r) => r.some((x) => x.trim()));
}
/** Forma en que se guarda una tabla ya leída, para poder reinterpretarla. */
export const toTsv = (rows: string[][]) => rows.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, " ")).map((c) => (/[",;]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join("\t")).join("\n");

function findColumns(rows: string[][], aliases: Record<string, string>): { at: number; columns: (Column | null)[] } | null {
  for (let at = 0; at < Math.min(rows.length, 15); at++) {
    const used = new Set<Column>();
    const columns = rows[at]!.map((cell) => {
      const text = applyAliases(plain(cell), aliases);
      const hit = text.length <= 40 ? HEADERS.find(([name, re]) => !used.has(name) && re.test(text))?.[0] : undefined;
      if (hit) used.add(hit);
      return hit ?? null;
    });
    if (used.has("model") && used.has("cost")) return { at, columns };
  }
  return null;
}

/** Con encabezados reconocibles se lee por columna. Sin ellos, cada fila se lee como un renglón de texto. */
export function parseTable(rows: string[][], o: ParseOptions): ParsedList {
  const head = findColumns(rows, o.profile.aliases);
  if (!head) return parseText(rows.map((r) => r.filter((c) => c.trim()).join(" ")).join("\n"), o);
  const items: ParsedItem[] = [];
  const skipped = rows.slice(0, head.at).map((r) => r.join(" ").trim()).filter(Boolean);
  for (const row of rows.slice(head.at + 1)) {
    const cell = (c: Column) => (row[head.columns.indexOf(c)] ?? "").trim();
    const clean = (c: Column) => applyAliases(plain(cell(c)), o.profile.aliases).trim();
    const raw = row.filter((c) => c.trim()).join(" | ");
    if (!cell("model") || items.length >= MAX_ITEMS || word("ipad|macbook|airpods?|watch|samsung|xiaomi|motorola").test(clean("model"))) { if (raw) skipped.push(raw.slice(0, 200)); continue; }
    const main = new Line(clean("model"));
    if (/^1[1-9](?![0-9])/.test(main.text)) main.text = `iphone ${main.text}`;
    const model = readModel(main, true);
    const storageCell = clean("storage");
    const storage = (storageCell && readStorage(new Line(/^[12]$/.test(storageCell) ? `${storageCell}tb` : storageCell), null)) || readStorage(main, model?.id ?? null);
    const condition = readCondition(new Line(clean("condition"))) ?? readCondition(new Line(clean("cosmetic"))) ?? readCondition(main);
    const batteryCell = clean("battery").replace(/[^\d.,]/g, "").replace(",", ".");
    // Excel guarda 88% como 0,88.
    const pct = batteryCell ? Math.round(Number(batteryCell) <= 1 ? Number(batteryCell) * 100 : Number(batteryCell)) : null;
    const battery = pct === null ? readBattery(main) : { pct: pct >= 1 && pct <= 100 ? pct : 0, confidence: 95 };
    const declared = `${clean("currency")} ${plain(rows[head.at]![head.columns.indexOf("cost")] ?? "")}`;
    const currency = word(ARS).test(declared) ? "ARS" : new RegExp(`(?<![a-z])(?:${USD})(?![a-z])`).test(declared) ? "USD" : null;
    const costCell = clean("cost");
    // Excel puede traer 450.123456. Tres decimales, en cambio, son miles: 1.250.
    const amount = readNumber(costCell.replace(/[^\d.,]/g, "").replace(/(\.\d{2})\d{2,}$/, "$1"));
    const own = readPrice(new Line(costCell), null);
    const price = amount === null ? null : { cost: amount, currency: own?.currency ?? currency ?? o.profile.defaultCurrency, confidence: own?.currency || currency ? 97 : 88 };
    const colors = readColors(new Line(clean("color")));
    const allColors = colors.length > 0 ? colors : readColors(main);
    const rawColor = colors.length === 0 && cell("color") ? tidy(cell("color"), 40) : null;
    const stock = clean("listed");
    const split = allColors.length > 1 && condition?.value === "nuevo";
    for (const color of split ? allColors : [allColors[0] ?? rawColor]) {
      items.push(build(raw, o, {
        model, storage, color, manyColors: allColors.length > 1 && !split, colorConfidence: rawColor ? 85 : 95, condition, battery, price,
        cosmetic: cell("cosmetic") && !readCondition(new Line(clean("cosmetic"))) ? cell("cosmetic") : null, repairs: /^(no|ninguna|-|n\/a)$/.test(clean("repairs")) ? null : cell("repairs"), notes: cell("notes"),
        ref: tidy(cell("ref"), 60), listed: !(GONE.test(`${stock} ${clean("notes")}`) || /^(0|no|false)$/.test(stock)), soon: SOON.test(`${stock} ${clean("notes")}`),
        marked: head.columns.includes("star") && /^(si|x|1|true|ok)$/.test(clean("star")),
      }));
    }
  }
  return { items, skipped: skipped.slice(0, 200) };
}

/** Relee los datos de una fila corregida a mano: qué sigue faltando para poder publicarla. */
export function missingFields(i: { modelId: string | null; storageGb: number | null; color: string | null; condition: Condition | null; batteryPct: number | null; costUsd: number | null }): string[] {
  return [
    !i.modelId && "Falta el modelo", !i.storageGb && "Falta la capacidad", i.modelId && i.storageGb && !getModel(i.modelId)?.storagesGb.includes(i.storageGb) && "Ese modelo no existe con esa capacidad",
    !i.color && "Falta el color", !i.condition && "Falta saber si es nuevo o usado", i.condition === "usado" && !i.batteryPct && "Falta la batería", !i.costUsd && "Falta el costo",
  ].filter((x) => typeof x === "string");
}
/** Confianza general: la del dato más flojo entre los que definen precio y equipo. */
export const overallConfidence = (i: Pick<ParsedItem, "confidence" | "issues">, reviewed: boolean): number =>
  reviewed ? 100 : Math.min(i.issues.length > 0 ? 75 : 100, ...(["model", "storage", "condition", "cost"] as const).map((k) => i.confidence[k] ?? 0));

