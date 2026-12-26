import { z } from "./zod";
import { CONDITIONS, type PublicProduct } from "./product";

export const SORTS = ["novedades", "precio-asc", "precio-desc"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABEL: Record<Sort, string> = {
  novedades: "Más recientes",
  "precio-asc": "Menor precio",
  "precio-desc": "Mayor precio",
};

const optionalInt = z.coerce.number().int().positive().optional().catch(undefined);

/** Un parámetro inválido se ignora: un enlace viejo o mal copiado nunca rompe el catálogo. */
export const catalogFiltersSchema = z.object({
  generacion: z.string().max(40).optional().catch(undefined),
  modelo: z.string().max(40).optional().catch(undefined),
  condicion: z.enum(CONDITIONS).optional().catch(undefined),
  capacidad: optionalInt,
  precioMax: optionalInt,
  bateriaMin: optionalInt,
  orden: z.enum(SORTS).catch("novedades"),
});
export type CatalogFilters = z.infer<typeof catalogFiltersSchema>;

export function parseFilters(params: Record<string, string | string[] | undefined>): CatalogFilters {
  const flat = Object.fromEntries(
    Object.entries(params).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) || undefined]),
  );
  return catalogFiltersSchema.parse(flat);
}

const byNewest = (a: PublicProduct, b: PublicProduct) => b.createdAt.localeCompare(a.createdAt);

export function applyFilters(products: PublicProduct[], f: CatalogFilters): PublicProduct[] {
  return products
    .filter(
      (p) =>
        (!f.generacion || p.generation === f.generacion) &&
        (!f.modelo || p.modelId === f.modelo) &&
        (!f.condicion || p.condition === f.condicion) &&
        (!f.capacidad || p.storageGb === f.capacidad) &&
        (!f.precioMax || p.priceUsd <= f.precioMax) &&
        // Los nuevos no informan batería: no se excluyen por ese dato.
        (!f.bateriaMin || p.batteryPct === null || p.batteryPct >= f.bateriaMin),
    )
    .sort((a, b) => {
      if (f.orden === "precio-asc") return a.priceUsd - b.priceUsd || byNewest(a, b);
      if (f.orden === "precio-desc") return b.priceUsd - a.priceUsd || byNewest(a, b);
      return byNewest(a, b);
    });
}

export function countActiveFilters(f: CatalogFilters): number {
  return Object.entries(f).filter(([key, value]) => key !== "orden" && value !== undefined).length;
}
