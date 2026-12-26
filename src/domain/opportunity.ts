import { formatUsd, type Condition } from "./product";

/**
 * Puntuación de 0 a 100 para decidir qué mirar primero. Es orientativa: no es una probabilidad de venta.
 * Solo cuentan los factores con datos. Los demás se informan como incertidumbre, nunca como algo bueno o malo.
 */
export const FACTORS = { precio: "Precio frente a comparables", ganancia: "Ganancia dentro de la lista", bateria: "Batería", demanda: "Consultas en la web", rotacion: "Ventas propias", proveedor: "Confiabilidad del proveedor", criterio: "Mi criterio" };
export type Factor = keyof typeof FACTORS;
export type Weights = Partial<Record<Factor, number>>;

export interface Candidate {
  id: string; supplierId: string; modelId: string | null; storageGb: number | null; condition: Condition | null; batteryPct: number | null; color: string | null; costUsd: number | null;
  repairs: string | null; marginPct: number | null; offerId: string | null;
}
/** Un costo ya registrado: de otra fecha del mismo proveedor o vigente en otro. */
export interface Reference { offerId: string; supplierId: string; modelId: string; storageGb: number; condition: Condition; batteryPct: number | null; costUsd: number; current: boolean }
export interface Signals { inquiries: Record<string, number>; sold: Record<string, number>; days: Record<string, number | null>; reliability: Record<string, number | null> }
/** Lo que el dueño explicó. Cada condición vacía significa "me da igual". */
export const VERDICTS = { "muy-buena": "Muy buena oferta", buena: "Buena oferta", floja: "Oferta floja", "no-me-sirve": "No me sirve" };
const VERDICT_VALUE: Record<keyof typeof VERDICTS, number> = { "muy-buena": 100, buena: 75, floja: 25, "no-me-sirve": 0 };
export interface Criterion {
  id: number; explanation: string; verdict: keyof typeof VERDICTS; model_id: string | null; condition: Condition | null; color: string | null; min_storage: number | null;
  min_battery: number | null; max_battery: number | null; max_cost: number | null; min_margin_pct: number | null; repairs: "con" | "sin" | null;
}
export const hasConditions = (k: Criterion): boolean => [k.model_id, k.condition, k.color, k.min_storage, k.min_battery, k.max_battery, k.max_cost, k.min_margin_pct, k.repairs].some((v) => v !== null);
/** Coincide solo si cada condición se puede comprobar: un dato que falta nunca cuenta como cumplido. */
export const matches = (k: Criterion, c: Candidate): boolean =>
  hasConditions(k)
  && (k.model_id === null || k.model_id === c.modelId) && (k.condition === null || k.condition === c.condition)
  && (k.color === null || (c.color ?? "").toLowerCase().includes(k.color.toLowerCase()))
  && (k.min_storage === null || (c.storageGb ?? 0) >= k.min_storage)
  && (k.min_battery === null || (c.batteryPct !== null && c.batteryPct >= k.min_battery)) && (k.max_battery === null || (c.batteryPct !== null && c.batteryPct <= k.max_battery))
  && (k.max_cost === null || (c.costUsd !== null && c.costUsd <= k.max_cost)) && (k.min_margin_pct === null || (c.marginPct !== null && c.marginPct >= k.min_margin_pct))
  && (k.repairs === null || (k.repairs === "con") === (c.repairs !== null));

export interface Score { score: number | null; coverage: number; reasons: string[]; missing: string[] }

const MIN_COMPARABLES = 3;
const MIN_INQUIRIES = 10;
const MIN_SALES = 5;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Mismo modelo, capacidad y condición. En usados, además, batería parecida: si no se sabe, no se compara. */
export const comparable = (a: Candidate, b: Pick<Reference, "modelId" | "storageGb" | "condition" | "batteryPct">): boolean =>
  a.modelId === b.modelId && a.storageGb === b.storageGb && a.condition === b.condition
  && (a.condition === "nuevo" || (a.batteryPct !== null && b.batteryPct !== null && Math.abs(a.batteryPct - b.batteryPct) <= 5));

export function scoreCandidate(c: Candidate, list: Candidate[], references: Reference[], signals: Signals, weights: Weights, criteria: Criterion[] = []): Score {
  const values: Partial<Record<Factor, number>> = {};
  const reasons: string[] = [];
  const model = c.modelId ?? "";

  const similar = references.filter((r) => !(r.current && r.offerId === c.offerId) && comparable(c, r));
  if (c.costUsd !== null && similar.length >= MIN_COMPARABLES) {
    const average = mean(similar.map((r) => r.costUsd));
    const gap = (average - c.costUsd) / average;
    // 20% más barato que el promedio es 100; 20% más caro es 0.
    values.precio = clamp(50 + gap * 250);
    if (Math.abs(gap) >= 0.02) reasons.push(`Cuesta ${Math.round(Math.abs(gap) * 100)}% ${gap > 0 ? "menos" : "más"} que el promedio de ${similar.length} costos comparables (${formatUsd(average)})`);
  }
  const elsewhere = c.costUsd === null ? [] : references.filter((r) => r.current && r.supplierId !== c.supplierId && comparable(c, r) && r.costUsd < c.costUsd!);
  if (elsewhere.length > 0) reasons.push(`Hay una alternativa más barata de otro proveedor: ${formatUsd(Math.min(...elsewhere.map((r) => r.costUsd)))}`);

  const margins = list.map((x) => x.marginPct).filter((m) => m !== null);
  if (c.marginPct !== null && margins.length >= MIN_COMPARABLES && Math.max(...margins) > Math.min(...margins)) {
    values.ganancia = ((c.marginPct - Math.min(...margins)) / (Math.max(...margins) - Math.min(...margins))) * 100;
    if (values.ganancia >= 75) reasons.push("De los márgenes más altos de esta lista");
  }

  if (c.condition === "usado" && c.batteryPct !== null) {
    // 70% o menos es 0 y 100% es 100: por debajo de 80 ya suele pedir cambio.
    values.bateria = clamp(((c.batteryPct - 70) / 30) * 100);
    const cheaper = c.costUsd === null ? undefined : list.filter((x) => x.id !== c.id && x.modelId === c.modelId && x.storageGb === c.storageGb && x.condition === "usado" && x.batteryPct !== null
      && x.costUsd !== null && x.batteryPct <= c.batteryPct! - 5 && c.costUsd! - x.costUsd >= 0 && c.costUsd! - x.costUsd <= x.costUsd * 0.05)[0];
    if (cheaper) reasons.push(`${c.batteryPct - cheaper.batteryPct!} puntos más de batería que otro igual, por ${formatUsd(c.costUsd! - cheaper.costUsd!)} de diferencia`);
    else if (c.batteryPct < 80) reasons.push(`Batería baja: ${c.batteryPct}%`);
  }

  const asks = Object.values(signals.inquiries);
  if (asks.reduce((a, b) => a + b, 0) >= MIN_INQUIRIES) {
    const n = signals.inquiries[model] ?? 0;
    values.demanda = (n / Math.max(...asks)) * 100;
    if (n > 0 && values.demanda >= 50) reasons.push(`Modelo consultado: ${n} ${n === 1 ? "consulta" : "consultas"} en 180 días`);
  }
  const sales = Object.values(signals.sold);
  if (sales.reduce((a, b) => a + b, 0) >= MIN_SALES) {
    const n = signals.sold[model] ?? 0;
    values.rotacion = (n / Math.max(...sales)) * 100;
    const days = signals.days[model];
    if (n > 0 && values.rotacion >= 50) reasons.push(`Se vende: ${n} en 180 días${typeof days === "number" ? `, en ${Math.round(days)} días promedio` : ""}`);
  }
  const reliability = signals.reliability[c.supplierId];
  if (reliability) values.proveedor = reliability * 20;
  const mine = criteria.filter((k) => matches(k, c));
  if (mine.length > 0) values.criterio = mean(mine.map((k) => VERDICT_VALUE[k.verdict]));
  reasons.unshift(...mine.map((k) => `Tu criterio (${VERDICTS[k.verdict].toLowerCase()}): ${k.explanation.replace(/[.\s]+$/, "")}`));
  // Una reparación informada baja la prioridad. Que no informe nada no suma: es un dato que falta.
  if (c.repairs) reasons.push(`Informa reparaciones: ${c.repairs}`);

  const used = (Object.keys(FACTORS) as Factor[]).filter((f) => (f !== "bateria" || c.condition !== "nuevo") && (f !== "criterio" || mine.length > 0)).map((f) => ({ f, weight: weights[f] ?? 1, value: values[f] })).filter((x) => x.weight > 0);
  const total = used.reduce((sum, x) => sum + x.weight, 0);
  const known = used.filter((x) => x.value !== undefined);
  const covered = known.reduce((sum, x) => sum + x.weight, 0);
  const raw = covered === 0 ? null : known.reduce((sum, x) => sum + x.value! * x.weight, 0) / covered;
  return {
    score: raw === null ? null : Math.round(clamp(raw - (c.repairs ? 15 : 0))),
    coverage: total === 0 ? 0 : Math.round((covered / total) * 100),
    reasons, missing: used.filter((x) => x.value === undefined).map((x) => FACTORS[x.f]),
  };
}
export const uncertainty = (coverage: number): string => (coverage >= 70 ? "baja" : coverage >= 40 ? "media" : "alta");
