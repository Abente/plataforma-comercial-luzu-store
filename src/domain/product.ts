import type { InventoryRecord } from "./inventory";
import { formatStorage } from "./iphone-models";

export const CONDITIONS = ["nuevo", "usado"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const CONDITION_LABEL: Record<Condition, string> = { nuevo: "Nuevo", usado: "Usado" };

/** Entrega inmediata: la unidad ya es de Luzu. Por encargo: se trae para el cliente, con seña. */
export const DELIVERIES = ["inmediata", "por-encargo"] as const;
export type Delivery = (typeof DELIVERIES)[number];
export const DELIVERY_LABEL: Record<Delivery, string> = { inmediata: "Entrega inmediata", "por-encargo": "Disponible por encargo" };

/** Lo único que puede llegar al navegador. No incluye estado interno ni banderas. */
export type PublicProduct = Omit<InventoryRecord, "status" | "published"> & {
  modelName: string;
  generation: string;
};

const usd = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0, signDisplay: "negative" });
export const formatUsd = (amount: number): string => `USD ${usd.format(amount)}`;

export const productTitle = (p: Pick<PublicProduct, "modelName" | "storageGb">): string =>
  `${p.modelName} ${formatStorage(p.storageGb)}`;

/** Lo mínimo para mostrar el equipo elegido en otras pantallas. */
export interface Selection {
  slug: string;
  sku: string;
  title: string;
  detail: string;
  priceUsd: number;
  photo: string | null;
  delivery: Delivery;
}
export const toSelection = (p: PublicProduct): Selection => ({
  slug: p.slug,
  sku: p.sku,
  title: productTitle(p),
  detail: [CONDITION_LABEL[p.condition], p.color.toLowerCase(), p.batteryPct !== null && `batería ${p.batteryPct}%`, p.delivery === "por-encargo" && "por encargo"].filter(Boolean).join(", "),
  priceUsd: p.priceUsd,
  photo: p.photos[0]?.src ?? null,
  delivery: p.delivery,
});
