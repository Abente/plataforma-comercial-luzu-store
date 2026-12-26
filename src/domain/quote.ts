/**
 * Estados de una cotización de canje. La web solo puede emitir "pendiente":
 * "preliminar" exige tablas y reglas autorizadas (Fase 3) y "definitiva"
 * exige revisión física del equipo por una persona.
 */
export const QUOTE_STATUSES = ["pendiente", "preliminar", "definitiva"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  pendiente: "Pendiente de evaluación",
  preliminar: "Cotización preliminar",
  definitiva: "Cotización definitiva",
};

export const QUOTE_DISCLAIMER =
  "La cotización está sujeta a revisión del estado y funcionamiento del equipo.";
