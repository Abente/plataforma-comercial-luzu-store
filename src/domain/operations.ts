/** Vocabulario de la operación interna. Las claves coinciden con las de la base. */
export type KeyOf<T> = Extract<keyof T, string>;

export const PRODUCT_STATUS_LABEL = {
  disponible: "Disponible", reservado: "Reservado", vendido: "Vendido", "en-revision": "En revisión",
  "proximo-ingreso": "Próximo ingreso", "no-disponible": "No disponible",
};
export const ORIGIN_LABEL = { propio: "Stock propio", permuta: "Recibido en canje", encargo: "Traído por encargo", proveedor: "Oferta de proveedor" };

export const LEAD_STATUS_LABEL = {
  nuevo: "Nuevo", "pendiente-respuesta": "Pendiente de respuesta", "en-asesoramiento": "En asesoramiento", cotizado: "Cotizado",
  interesado: "Interesado", "visita-coordinada": "Visita coordinada", "seguimiento-pendiente": "Seguimiento pendiente",
  "venta-confirmada": "Venta confirmada", "venta-perdida": "Venta perdida", "sin-resultado": "Sin resultado conocido", postventa: "Postventa",
};
export const PRIORITY_LABEL = { alta: "Alta", media: "Media", baja: "Baja" };
export const INTERACTION_LABEL = { nota: "Nota", whatsapp: "WhatsApp", instagram: "Instagram", llamada: "Llamada", presencial: "En persona" };
export const CONSENT_LABEL = { recordatorio: "Acepta recordatorios", seguimiento: "Acepta seguimiento", baja: "Pidió la baja" };

export const APPOINTMENT_REASON_LABEL = { compra: "Ver o comprar un equipo", canje: "Entregar mi iPhone", servicio: "Servicio técnico", retiro: "Retirar un equipo" };
export type AppointmentReason = KeyOf<typeof APPOINTMENT_REASON_LABEL>;
export const APPOINTMENT_STATUS_LABEL = { pendiente: "Pendiente de confirmación", confirmado: "Confirmado", cancelado: "Cancelado", realizado: "Realizado", ausente: "No vino" };

export const SERVICE_LABEL = { bateria: "Batería", pantalla: "Pantalla", carga: "Carga", camara: "Cámara", audio: "Audio", diagnostico: "Diagnóstico", otra: "Otra reparación" };
export const VARIANT_LABEL = { "con-flex": "Con flex", "sin-flex": "Sin flex" };
export const REPAIR_STATUS_LABEL = {
  recibido: "Recibido", "en-diagnostico": "En diagnóstico", "presupuesto-pendiente": "Presupuesto pendiente", "en-reparacion": "En reparación",
  "control-de-calidad": "Control de calidad", "listo-para-retirar": "Listo para retirar", entregado: "Entregado", cancelado: "Cancelado",
};
/** Recorrido visible para el cliente. "Cancelado" queda fuera. */
export const REPAIR_STEPS = ["recibido", "en-diagnostico", "presupuesto-pendiente", "en-reparacion", "control-de-calidad", "listo-para-retirar", "entregado"] as const;

export const UNIT_COST_LABEL = { reparacion: "Reparación", acondicionamiento: "Acondicionamiento", gasto: "Gasto asociado" };
export const PAYMENT_LABEL = { usd: "Dólares", ars: "Pesos", mixto: "Dólares y pesos", otro: "Otro" };
export const ROLE_LABEL = { admin: "Administrador", vendedor: "Vendedor" };

export const labelOf = (map: Record<string, string>, key: string | null | undefined): string => (key ? (map[key] ?? key) : "—");

/** Número para wa.me a partir de lo que escribió el cliente. null si no se puede armar con seguridad. */
// Los códigos de área argentinos son 11 o empiezan con 2 o 3: "15 1234 5678" no trae código.
export function whatsappNumber(phone: string | null): string | null {
  let digits = (phone ?? "").replace(/\D/g, "").replace(/^54/, "").replace(/^9/, "").replace(/^0/, "");
  // "11 15 1234 5678": el 15 no va en el formato internacional.
  if (digits.length === 12) digits = digits.replace(/^(11|\d{3}|\d{4})15/, "$1");
  return /^(11|[23])\d+$/.test(digits) && digits.length === 10 ? `549${digits}` : null;
}
