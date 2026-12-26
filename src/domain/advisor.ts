import { formatStorage, getModel } from "./iphone-models";
import { formatUsd, type PublicProduct } from "./product";
import type { AdvisorRequest } from "./requests";

export interface Recommendation {
  product: PublicProduct;
  reason: string;
  pros: string[];
  cons: string[];
  /** Precio del equipo menos presupuesto. Negativo: sobra; positivo: falta. */
  priceDelta: number;
}

/** Cuánto por encima del presupuesto se admite si además hay equipo para entregar. */
const TRADE_IN_STRETCH = 1.25;
const WEIGHT = { poca: 0, media: 1, mucha: 2.5 } as const;

/**
 * Motor determinístico. Solo usa datos del inventario publicado y hechos del modelo,
 * así que no puede inventar precio, stock ni especificaciones.
 * Contrato pensado para que en Fase 4 un modelo de lenguaje redacte sobre este
 * resultado, sin elegir ni alterar los equipos.
 */
export function recommend(products: PublicProduct[], req: AdvisorRequest, limit = 3): Recommendation[] {
  const budget = Number(req.budgetUsd);
  const minStorage = Number(req.minStorageGb);
  const ceiling = req.hasTradeIn === "si" ? budget * TRADE_IN_STRETCH : budget;

  const scored = products
    .filter(
      (p) =>
        p.priceUsd <= ceiling &&
        p.storageGb >= minStorage &&
        (req.condition === "indistinto" || p.condition === req.condition),
    )
    .map((product) => ({ product, score: score(product, req, budget) }))
    .sort((a, b) => b.score - a.score || a.product.priceUsd - b.product.priceUsd);

  // Un solo ejemplar por modelo y capacidad: tres opciones iguales no ayudan a decidir.
  const seen = new Set<string>();
  const picks = scored.filter(({ product }) => {
    const key = `${product.modelId}-${product.storageGb}-${product.condition}`;
    return seen.has(key) ? false : seen.add(key);
  });

  return picks.slice(0, limit).map(({ product }) => explain(product, req, budget));
}

function score(p: PublicProduct, req: AdvisorRequest, budget: number): number {
  const model = getModel(p.modelId);
  if (!model) return 0;
  const camera = WEIGHT[req.camera] + (req.use === "redes-y-fotos" ? 1 : 0);
  const battery = WEIGHT[req.battery] + (req.use === "juegos-y-video" ? 1 : 0);
  let total = (model.year - 2019) * 1.2;
  if (model.telephoto) total += camera * 1.5;
  if (model.large) total += battery * 1.5;
  if (p.batteryPct !== null) total -= ((100 - p.batteryPct) / 10) * (0.5 + battery * 0.4);
  if (p.priceUsd > budget) total -= 2 + ((p.priceUsd - budget) / budget) * 8;
  return total;
}

function explain(p: PublicProduct, req: AdvisorRequest, budget: number): Recommendation {
  const model = getModel(p.modelId)!;
  const delta = p.priceUsd - budget;
  const wantsCamera = req.camera === "mucha" || req.use === "redes-y-fotos";
  const wantsBattery = req.battery === "mucha" || req.use === "juegos-y-video";
  const pros: string[] = [];
  const cons: string[] = [];

  if (model.telephoto) pros.push("Suma cámara teleobjetivo, útil para retratos y zoom.");
  else if (wantsCamera) cons.push("No tiene cámara teleobjetivo; los modelos Pro sí.");

  if (model.large) pros.push("Es la versión grande: pantalla más amplia y más batería que la estándar.");
  else if (wantsBattery) cons.push("No es la versión con la batería más grande de su generación.");

  if (p.delivery === "inmediata") pros.push("Tiene entrega inmediata, sin seña.");
  else cons.push("Es por encargo: confirmamos que esté y se pide con seña.");
  if (p.condition === "nuevo") pros.push("Es un equipo nuevo.");
  if (p.batteryPct !== null) {
    if (p.batteryPct >= 90) pros.push(`Batería al ${p.batteryPct}%.`);
    else cons.push(`Batería al ${p.batteryPct}%: va a durar menos que una nueva.`);
  }
  if (p.repairHistory) cons.push(`Historial de reparaciones: ${p.repairHistory}`);
  if (delta > 0) cons.push(`Supera tu presupuesto en ${formatUsd(delta)}, antes de descontar tu equipo.`);

  const fits =
    delta > 0
      ? "Puede entrar en tu presupuesto si entregás tu equipo como parte de pago"
      : delta === 0
        ? "Coincide con tu presupuesto"
        : `Entra en tu presupuesto y te quedan ${formatUsd(-delta)}`;
  const match =
    wantsCamera && model.telephoto
      ? ", y prioriza la cámara, como pediste"
      : wantsBattery && model.large
        ? ", y prioriza la batería, como pediste"
        : `, con ${formatStorage(p.storageGb)} de capacidad`;

  return { product: p, reason: `${fits}${match}.`, pros, cons, priceDelta: delta };
}
