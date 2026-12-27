import "server-only";
import { env } from "@/config/env";
import { asPublic } from "./db";
import { parseInventory, type InventoryRecord } from "@/domain/inventory";

/** Una fuente entrega filas crudas; la validación es común a todas. */
type InventorySource = () => Promise<unknown>;

/** Agregar Google Sheets es sumar una entrada acá. Hay una sola fuente activa por entorno. */
const SOURCES: Record<typeof env.inventorySource, InventorySource> = {
  file: async () => (await import("../../content/inventory.json")).default,
  database: () =>
    asPublic(async (tx) => {
      const rows = await tx`
        select id, sku, slug, model_id as "modelId", storage_gb as "storageGb", color, condition, battery_pct as "batteryPct", cosmetic,
          repair_history as "repairHistory", price_usd as "priceUsd", warranty, description, photos, delivery, status, published, featured,
          created_at as "createdAt", confirmed_at as "confirmedAt"
        from public.products`;
      return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), confirmedAt: r.confirmedAt.toISOString() }));
    }),
  demo: async () => (await import("../../content/demo-inventory")).demoInventory(),
};

export async function loadInventory(): Promise<InventoryRecord[]> {
  const { records, errors } = parseInventory(await SOURCES[env.inventorySource]());
  for (const e of errors) {
    console.error(`[inventario] fila ${e.index} (${e.id ?? "sin id"}) descartada: ${e.message}`);
  }
  return records;
}
