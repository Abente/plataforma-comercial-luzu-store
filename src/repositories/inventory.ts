import "server-only";
import { env } from "@/config/env";
import { parseInventory, type InventoryRecord } from "@/domain/product";

/** Una fuente entrega filas crudas; la validación es común a todas. */
type InventorySource = () => Promise<unknown>;

/** Agregar Supabase o Google Sheets es sumar una entrada acá. Hay una sola fuente activa por entorno. */
const SOURCES: Record<typeof env.inventorySource, InventorySource> = {
  file: async () => (await import("../../content/inventory.json")).default,
  demo: async () => (await import("../../content/demo-inventory")).demoInventory(),
};

export async function loadInventory(): Promise<InventoryRecord[]> {
  const { records, errors } = parseInventory(await SOURCES[env.inventorySource]());
  for (const e of errors) {
    console.error(`[inventario] fila ${e.index} (${e.id ?? "sin id"}) descartada: ${e.message}`);
  }
  return records;
}
