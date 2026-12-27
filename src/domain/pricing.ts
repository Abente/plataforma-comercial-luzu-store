import type { Condition } from "./product";

/** Reglas internas de precio. Se calculan solo en el servidor: nada de esto viaja al navegador del cliente. */
export const RULE_KINDS = { fija: "Ganancia fija (USD)", recargo: "Recargo sobre el costo (%)", margen: "Margen sobre el precio final (%)" };
export interface PriceRule {
  id: number; kind: keyof typeof RULE_KINDS; value: number;
  condition: Condition | null; model_id: string | null; supplier_id: string | null; cost_from: number | null; cost_to: number | null;
}
export interface PricePolicy { rules: PriceRule[]; extraCostUsd: number; roundTo: number; minMarginPct: number | null }
export interface Priced { modelId: string | null; condition: Condition | null; supplierId: string; costUsd: number }

/** Gana la más específica: modelo, después proveedor, después rango de costo, después condición. Si empatan, la última cargada. */
export function pickRule(rules: PriceRule[], x: Priced): PriceRule | null {
  const rank = (r: PriceRule) => (r.model_id ? 8 : 0) + (r.supplier_id ? 4 : 0) + (r.cost_from !== null || r.cost_to !== null ? 2 : 0) + (r.condition ? 1 : 0);
  return rules
    .filter((r) => (!r.model_id || r.model_id === x.modelId) && (!r.supplier_id || r.supplier_id === x.supplierId) && (!r.condition || r.condition === x.condition)
      && x.costUsd >= (r.cost_from ?? 0) && (r.cost_to === null || x.costUsd < r.cost_to))
    .sort((a, b) => rank(b) - rank(a) || b.id - a.id)[0] ?? null;
}

/** Recargo del 20% sobre 500 da 600. Margen del 20% sobre el precio final da 625. No son lo mismo. */
export function suggestPrice(policy: PricePolicy, x: Priced): { price: number; rule: PriceRule } | null {
  const rule = pickRule(policy.rules, x);
  if (!rule) return null;
  const base = x.costUsd + policy.extraCostUsd;
  const price = rule.kind === "fija" ? base + rule.value : rule.kind === "recargo" ? base * (1 + rule.value / 100) : base / (1 - rule.value / 100);
  // Se redondea hacia arriba: nunca se cobra menos de lo que pide la regla.
  return { price: Math.ceil(Math.round((price / policy.roundTo) * 1e6) / 1e6) * policy.roundTo, rule };
}

export function profitOf(policy: Pick<PricePolicy, "extraCostUsd" | "minMarginPct">, costUsd: number, price: number) {
  const profit = Math.round((price - costUsd - policy.extraCostUsd) * 100) / 100;
  const marginPct = (profit / price) * 100;
  // La tolerancia evita avisar de más cuando el margen es exactamente el mínimo: 29/100 da 28,999….
  return { profit, marginPct, belowMin: profit <= 0 || (policy.minMarginPct !== null && marginPct < policy.minMarginPct - 1e-9) };
}
