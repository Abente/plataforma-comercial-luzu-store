import "server-only";
import { cache } from "react";
import { env } from "@/config/env";
import { isPubliclyVisible, toPublicProduct, type PublicProduct } from "@/domain/product";
import { loadInventory } from "@/repositories/inventory";

/** Única puerta de salida del inventario hacia páginas y acciones públicas. */
export const getPublicProducts = cache(async (): Promise<PublicProduct[]> => {
  const policy = { now: new Date(), maxAgeHours: env.inventoryMaxAgeHours };
  try {
    return (await loadInventory()).filter((r) => isPubliclyVisible(r, policy)).map(toPublicProduct);
  } catch (error) {
    // Si la fuente falla no se ofrece nada: mejor catálogo vacío que stock sin confirmar.
    console.error("[inventario] fuente no disponible", error);
    return [];
  }
});

export async function getProductBySlug(slug: string): Promise<PublicProduct | undefined> {
  return (await getPublicProducts()).find((p) => p.slug === slug);
}

export async function getFeaturedProducts(limit = 4): Promise<PublicProduct[]> {
  return (await getPublicProducts()).filter((p) => p.featured).slice(0, limit);
}
