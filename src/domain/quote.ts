import { cosmeticOf, type TradeInRequest } from "./requests";

/**
 * Estados de una cotización de canje. La web emite "pendiente", o "preliminar" si el responsable
 * cargó y habilitó las tablas. "Definitiva" exige revisión física del equipo por una persona.
 */
export const QUOTE_STATUSES = ["pendiente", "preliminar", "definitiva"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  pendiente: "Pendiente de evaluación",
  preliminar: "Cotización preliminar",
  definitiva: "Cotización definitiva",
};

export const QUOTE_DISCLAIMER =
  "El valor es estimado y vale si el equipo está como lo describiste. El definitivo se confirma cuando lo revisamos en persona.";

export const DEDUCTIONS = [
  "detalles-leves", "marcas-visibles", "golpes-o-roturas", "bateria-con-flex", "pantalla", "biometria", "camaras", "carga",
] as const;
export type Deduction = (typeof DEDUCTIONS)[number];
export const DEDUCTION_LABEL: Record<Deduction, string> = {
  "detalles-leves": "Estética: detalles leves",
  "marcas-visibles": "Estética: marcas visibles",
  "golpes-o-roturas": "Estética: golpes o roturas",
  "bateria-con-flex": "Cambio de batería con flex",
  pantalla: "Falla de pantalla",
  biometria: "Falla de Face ID o Touch ID",
  camaras: "Falla de cámaras",
  carga: "Falla de carga",
};

/** Tablas autorizadas y vigentes para ese modelo. Son internas: al cliente solo le llega el total. */
export interface QuoteInputs {
  value: number | null;
  batteryMin: number | null;
  deductions: Partial<Record<Deduction, number>>;
}

/**
 * Valor estimado de toma, o null si corresponde que lo evalúe una persona.
 * Regla: ante cualquier dato que falte, dudoso o sin importe autorizado, no se calcula.
 */
export function estimateTradeIn(r: TradeInRequest, inputs: QuoteInputs | null): number | null {
  if (!inputs || inputs.value === null || inputs.batteryMin === null) return null;
  const parts = { pantalla: r.screen, biometria: r.biometrics, camaras: r.cameras, carga: r.charging };
  const uncertain = r.batteryUnknown || r.storageGb === "no-se" || r.repaired !== "no" || r.otherIssues !== "" || Object.values(parts).includes("no-se");
  const cosmetic = cosmeticOf(r);
  if (uncertain || !cosmetic) return null;

  const applied: Deduction[] = [];
  if (cosmetic !== "como-nuevo") applied.push(cosmetic);
  if (Number(r.batteryPct) < inputs.batteryMin) applied.push("bateria-con-flex");
  for (const [part, state] of Object.entries(parts)) if (state === "falla") applied.push(part as Deduction);

  let total = inputs.value;
  for (const concept of applied) {
    const amount = inputs.deductions[concept];
    if (amount === undefined) return null;
    total -= amount;
  }
  // Se redondea antes de comparar: un resto de centavos no es una oferta de USD 0.
  return Math.floor(total) > 0 ? Math.floor(total) : null;
}
