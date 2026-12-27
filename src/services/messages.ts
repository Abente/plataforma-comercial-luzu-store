import { NEED_LABEL, type CatalogFilters } from "@/domain/catalog-filters";
import { APPOINTMENT_REASON_LABEL } from "@/domain/operations";
import { formatStorage, getModel, OTHER_MODEL } from "@/domain/iphone-models";
import { CONDITION_LABEL, formatUsd, productTitle, type PublicProduct, type Selection } from "@/domain/product";
import {
  CONDITION_PREFERENCE_LABEL,
  COSMETIC_LABEL,
  cosmeticOf,
  FAULT_LABEL,
  IMPORTANCE_LABEL,
  MARK_FIELDS,
  MARK_QUESTIONS,
  PARTS_LABEL,
  USE_LABEL,
  WORKS_LABEL,
  YES_NO_UNSURE_LABEL,
  type AdvisorRequest,
  type RepairRequest,
  type TradeInRequest,
  VISIT_DAY_LABEL,
  VISIT_DAYS,
  VISIT_TIME_LABEL,
  type VisitRequest,
} from "@/domain/requests";

export const generalMessage = (origin: string) =>
  `Hola Luzu! Quería hacerles una consulta.\n\nRef: web-${origin}`;

export function productMessage(p: PublicProduct, origin: string): string {
  return (
    `Hola Luzu! Estoy interesado en el ${p.modelName}, ${formatStorage(p.storageGb)}, ` +
    (p.delivery === "por-encargo"
      ? `${CONDITION_LABEL[p.condition].toLowerCase()}, por encargo. Quería confirmar disponibilidad, seña y entrega.`
      : `${CONDITION_LABEL[p.condition].toLowerCase()}. Quería consultar disponibilidad y coordinar la compra.`) +
    `\n\nRef: ${p.sku} · web-${origin}`
  );
}

const modelName = (r: { modelId: string; otherModel: string }) =>
  r.modelId === OTHER_MODEL ? r.otherModel : (getModel(r.modelId)?.name ?? r.modelId);

const lines = (items: (string | false)[]) => items.filter((i) => i !== false).join("\n");

export function tradeInMessage(r: TradeInRequest, reference: string, desired?: PublicProduct, takeUsd: number | null = null): string {
  const touch = getModel(r.modelId)?.biometrics === "touch-id";
  const biometrics = r.modelId === OTHER_MODEL ? "Face ID / Touch ID" : touch ? "Touch ID" : "Face ID";
  const cosmetic = cosmeticOf(r);
  const parts = r.replacedParts.map((p) => PARTS_LABEL[p]).join(", ");
  return lines([
    `Hola Luzu! Soy ${r.name} y quiero cotizar mi iPhone para plan canje.`,
    "",
    `Equipo: ${modelName(r)}${r.storageGb === "no-se" ? "" : `, ${formatStorage(Number(r.storageGb))}`}${r.color ? `, ${r.color}` : ""}`,
    `Batería: ${r.batteryUnknown ? "no sé" : `${r.batteryPct}%`}`,
    ...(cosmetic ? [`Estética: ${COSMETIC_LABEL[cosmetic]}`] : []),
    ...MARK_FIELDS.map((f) => `- ${MARK_QUESTIONS[f].short}: ${MARK_QUESTIONS[f].options[r[f]]}`),
    `Pantalla y táctil: ${WORKS_LABEL[r.screen]}`,
    `${biometrics}: ${WORKS_LABEL[r.biometrics]}`,
    `Cámaras: ${WORKS_LABEL[r.cameras]}`,
    `Carga: ${WORKS_LABEL[r.charging]}`,
    `Reparaciones: ${YES_NO_UNSURE_LABEL[r.repaired]}${r.repaired === "si" ? ` (${parts})` : ""}`,
    r.otherIssues !== "" && `Otros detalles: ${r.otherIssues}`,
    `Quiero llevarme: ${desired ? `${productTitle(desired)}, ${CONDITION_LABEL[desired.condition].toLowerCase()}, ${formatUsd(desired.priceUsd)} (${desired.sku})` : r.desired}`,
    takeUsd !== null && `Cotización preliminar de la web: ${formatUsd(takeUsd)}, sujeta a revisión.`,
    "",
    `Ref: ${reference} · web-canje`,
  ]);
}

export function repairMessage(r: RepairRequest, reference: string): string {
  return lines([
    `Hola Luzu! Soy ${r.name} y necesito servicio técnico.`,
    "",
    `Equipo: ${modelName(r)}`,
    `Falla: ${FAULT_LABEL[r.fault]}`,
    `Qué le pasa: ${r.symptoms}`,
    `Golpes o roturas: ${YES_NO_UNSURE_LABEL[r.physicalDamage]}`,
    `Contacto con líquidos: ${YES_NO_UNSURE_LABEL[r.liquid]}`,
    `Reparaciones anteriores: ${YES_NO_UNSURE_LABEL[r.repaired]}${r.previousRepairs ? ` (${r.previousRepairs})` : ""}`,
    "",
    `Ref: ${reference} · web-servicio`,
  ]);
}

export function advisorMessage(r: AdvisorRequest, picks: PublicProduct[]): string {
  return lines([
    "Hola Luzu! Usé el asesor de la web y quiero que me ayuden a elegir.",
    "",
    `Presupuesto: ${formatUsd(Number(r.budgetUsd))}`,
    `Uso: ${USE_LABEL[r.use]}`,
    `Me importa la cámara: ${IMPORTANCE_LABEL[r.camera].toLowerCase()}`,
    `Me importa la batería: ${IMPORTANCE_LABEL[r.battery].toLowerCase()}`,
    `Condición: ${CONDITION_PREFERENCE_LABEL[r.condition].toLowerCase()}`,
    r.minStorageGb !== "0" && `Capacidad mínima: ${formatStorage(Number(r.minStorageGb))}`,
    `Entrego un equipo: ${r.hasTradeIn === "si" ? "sí" : "no"}`,
    picks.length > 0 && `Me recomendó: ${picks.map((p) => `${productTitle(p)} (${p.sku})`).join(", ")}`,
    "",
    "Ref: web-asesor",
  ]);
}

export function visitMessage(r: VisitRequest, selected?: Selection): string {
  const days = VISIT_DAYS.filter((d) => r.days.includes(d)).map((d) => VISIT_DAY_LABEL[d].toLowerCase()).join(", ");
  return lines([
    `Hola Luzu! Soy ${r.name} y quiero coordinar una visita.`,
    "",
    `Motivo: ${APPOINTMENT_REASON_LABEL[r.reason]}`,
    `Días que puedo: ${days}`,
    `Horario: ${VISIT_TIME_LABEL[r.time].toLowerCase()}`,
    selected !== undefined && `Me interesa: ${selected.title}, ${selected.detail}.`,
    "",
    `Ref: ${selected ? `${selected.sku} · ` : ""}web-agenda`,
  ]);
}

/** Pedido de un equipo que no está publicado, con lo que el cliente ya filtró. */
export function wantedMessage(f: CatalogFilters): string {
  const model = f.modelo ? getModel(f.modelo)?.name : f.generacion;
  return lines([
    "Hola Luzu! Busqué en la web y no encontré lo que quiero. ¿Lo pueden conseguir?",
    "",
    model !== undefined && `Modelo: ${model}`,
    f.capacidad !== undefined && `Capacidad: ${formatStorage(f.capacidad)}`,
    f.condicion !== undefined && `Condición: ${CONDITION_LABEL[f.condicion].toLowerCase()}`,
    f.bateriaMin !== undefined && `Batería: ${f.bateriaMin}% o más`,
    f.uso !== undefined && `Me importa: ${NEED_LABEL[f.uso].toLowerCase()}`,
    f.precioMax !== undefined && `Presupuesto: hasta ${formatUsd(f.precioMax)}`,
    f.entrega !== undefined && `Entrega: ${f.entrega === "inmediata" ? "inmediata" : "puede ser por encargo"}`,
    f.toma !== undefined && `Entrego un equipo, estimado en la web en ${formatUsd(f.toma)}`,
    f.aporte !== undefined && `Puedo sumar: ${formatUsd(f.aporte)}`,
    "",
    "Ref: web-busqueda",
  ]);
}
