import { addDays, dayOf, formatTime } from "./dates";

export const ORDER_STATUS_LABEL = {
  solicitud: "Solicitud recibida", verificando: "Verificando disponibilidad", "disponibilidad-confirmada": "Disponibilidad confirmada", "pendiente-sena": "Pendiente de seña",
  "sena-acreditada": "Seña acreditada", "pedido-realizado": "Pedido realizado", "en-traslado": "En traslado", recibido: "Recibido", "en-revision": "En revisión",
  "listo-para-retirar": "Listo para retirar", entregado: "Entregado", cancelado: "Cancelado", incidencia: "Incidencia del proveedor",
  "devolucion-pendiente": "Devolución pendiente", "devolucion-realizada": "Devolución realizada",
};
export type OrderStatus = keyof typeof ORDER_STATUS_LABEL;
export const CLOSED_ORDER: OrderStatus[] = ["entregado", "cancelado", "devolucion-realizada"];
export const CURRENCY_LABEL = { USD: "Dólares", ARS: "Pesos", USDT: "USDT" };

/** Espejo de advance_order: la base decide, esto solo evita ofrecer botones que van a fallar. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  solicitud: ["verificando", "disponibilidad-confirmada", "cancelado"],
  verificando: ["disponibilidad-confirmada", "incidencia", "cancelado"],
  "disponibilidad-confirmada": ["pendiente-sena", "incidencia", "cancelado"],
  "pendiente-sena": ["sena-acreditada", "incidencia", "cancelado"],
  "sena-acreditada": ["pedido-realizado", "incidencia", "devolucion-pendiente", "cancelado"],
  "pedido-realizado": ["en-traslado", "recibido", "incidencia", "devolucion-pendiente", "cancelado"],
  "en-traslado": ["recibido", "incidencia"],
  recibido: ["en-revision", "incidencia"],
  "en-revision": ["listo-para-retirar", "incidencia"],
  "listo-para-retirar": ["incidencia", "devolucion-pendiente", "cancelado"],
  incidencia: ["verificando", "pedido-realizado", "en-revision", "devolucion-pendiente", "cancelado"],
  "devolucion-pendiente": ["devolucion-realizada"],
  entregado: [], cancelado: [], "devolucion-realizada": [],
};
export function nextStatuses(o: { status: OrderStatus; deposit_usd: number | null; unit_id: string | null }): OrderStatus[] {
  return NEXT_STATUS[o.status].filter((s) =>
    (s !== "devolucion-pendiente" || o.deposit_usd !== null)
    && (o.status !== "incidencia" || (s === "en-revision" ? o.unit_id !== null : s === "pedido-realizado" ? o.deposit_usd !== null && o.unit_id === null : s !== "verificando" || o.unit_id === null)));
}

export interface DeliveryPolicy { cutoff: string | null; weekdays: number[]; closedDays: string[] }
export interface DeliveryEstimate { day: string; when: string }

/**
 * Regla del negocio: seña de la mañana, entrega a la tarde; seña de la tarde, al día siguiente.
 * Sin hora de corte o días de entrega cargados no se estima. Una seña de un día no laborable tampoco: es una excepción a definir.
 */
export function estimateDelivery(creditedAt: Date, p: DeliveryPolicy): DeliveryEstimate | null {
  if (!p.cutoff || p.weekdays.length === 0) return null;
  const works = (day: string) => p.weekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !p.closedDays.includes(day);
  const day = dayOf(creditedAt);
  if (!works(day)) return null;
  if (formatTime(creditedAt) < p.cutoff.slice(0, 5)) return { day, when: "por la tarde" };
  let next = addDays(day, 1);
  for (let i = 0; i < 31 && !works(next); i++) next = addDays(next, 1);
  return works(next) ? { day: next, when: "durante el día" } : null;
}
