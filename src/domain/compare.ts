import { formatStorage, getModel } from "./iphone-models";
import { formatUsd, productTitle, type PublicProduct } from "./product";
import type { USES } from "./requests";

type Use = (typeof USES)[number];
export const MAX_COMPARE = 3;

/**
 * Cuál conviene para un uso, entre equipos que el cliente ya eligió. Los motivos solo nombran
 * diferencias reales entre ellos: si empatan en algo, no se menciona.
 */
export function bestFor(products: PublicProduct[], use: Use): { product: PublicProduct; reasons: string[]; tradeoff: string | null } | null {
  if (products.length < 2) return null;
  const facts = products.map((p) => ({ p, model: getModel(p.modelId)!, battery: p.batteryPct ?? 100 }));
  type Fact = (typeof facts)[number];
  const years = facts.map((f) => f.model.year);
  const span = (values: number[], v: number) => {
    const [lo, hi] = [Math.min(...values), Math.max(...values)];
    return hi === lo ? 0 : (v - lo) / (hi - lo);
  };
  const newer = (f: Fact) => span(years, f.model.year);
  const cheaper = (f: Fact) => 1 - span(products.map((p) => p.priceUsd), f.p.priceUsd);
  const battery = (f: Fact) => span(facts.map((x) => x.battery), f.battery);
  const storage = (f: Fact) => span(products.map((p) => p.storageGb), f.p.storageGb);
  const SCORE: Record<Use, (f: Fact) => number> = {
    "redes-y-fotos": (f) => (f.model.telephoto ? 3 : 0) + newer(f) * 2 + storage(f),
    "juegos-y-video": (f) => (f.model.large ? 2 : 0) + newer(f) * 3 + battery(f),
    trabajo: (f) => battery(f) * 2 + storage(f) * 2 + newer(f),
    "uso-diario": (f) => cheaper(f) * 3 + battery(f) * 2 + newer(f),
  };
  const best = facts.reduce((a, b) => (SCORE[use](b) > SCORE[use](a) ? b : a));
  const rest = facts.filter((f) => f !== best);
  const every = (test: (f: Fact) => boolean) => rest.every(test);

  const reasons = [
    best.model.telephoto && rest.some((f) => !f.model.telephoto) && "Tiene cámara teleobjetivo, para retratos y zoom.",
    best.model.large && rest.some((f) => !f.model.large) && "Es de los de pantalla grande.",
    every((f) => f.model.year < best.model.year) && `Es el modelo más nuevo de los que comparás (${best.model.year}).`,
    every((f) => f.battery < best.battery) && (best.p.batteryPct === null ? "Es nuevo: la batería no tiene uso." : `Es el que mejor batería tiene: ${best.p.batteryPct}%.`),
    every((f) => f.p.storageGb < best.p.storageGb) && `Es el de más capacidad: ${formatStorage(best.p.storageGb)}.`,
    every((f) => f.p.priceUsd > best.p.priceUsd) && `Es el de menor precio: ${formatUsd(best.p.priceUsd)}.`,
  ].filter((r) => r !== false);
  const cheapest = rest.reduce((a, b) => (b.p.priceUsd < a.p.priceUsd ? b : a));
  const gap = best.p.priceUsd - cheapest.p.priceUsd;
  return {
    product: best.p,
    reasons: reasons.length > 0 ? reasons : ["Son muy parecidos para ese uso: elegí por color, estado o precio."],
    tradeoff: gap > 0 ? `Cuesta ${formatUsd(gap)} más que el ${productTitle(cheapest.p)}.` : null,
  };
}
