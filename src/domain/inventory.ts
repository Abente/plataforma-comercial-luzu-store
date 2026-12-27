import { getModel } from "./iphone-models";
import { CONDITIONS, DELIVERIES, type PublicProduct } from "./product";
import * as z from "./zod";

/** Validación y publicación del inventario. Corre solo en el servidor: el navegador recibe PublicProduct. */
export const INVENTORY_STATUSES = [
  "disponible",
  "reservado",
  "vendido",
  "en-revision",
  "proximo-ingreso",
  "no-disponible",
] as const;

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido");

/**
 * Registro de inventario tal como lo entrega una fuente.
 * strictObject a propósito: un campo desconocido (p. ej. "costo" pegado desde una
 * planilla interna) invalida el registro en vez de filtrarse hacia la web.
 */
export const inventoryRecordSchema = z
  .strictObject({
    id: z.string().min(1),
    sku: z.string().min(1),
    slug,
    modelId: z.string().refine((id) => getModel(id) !== undefined, "Modelo desconocido"),
    storageGb: z.number().int().positive(),
    color: z.string().min(1),
    condition: z.enum(CONDITIONS),
    batteryPct: z.number().int().min(1).max(100).nullable(),
    cosmetic: z.string().min(1).nullable(),
    repairHistory: z.string().min(1).nullable(),
    priceUsd: z.number().positive(),
    warranty: z.string().min(1).nullable(),
    description: z.string().nullable(),
    photos: z.array(z.strictObject({ src: z.string().min(1), alt: z.string().min(1) })),
    delivery: z.enum(DELIVERIES),
    status: z.enum(INVENTORY_STATUSES),
    published: z.boolean(),
    featured: z.boolean(),
    createdAt: z.iso.datetime(),
    /** Última vez que una persona o sincronización confirmó stock y precio. */
    confirmedAt: z.iso.datetime(),
  })
  .refine((r) => r.condition !== "usado" || r.batteryPct !== null, {
    path: ["batteryPct"],
    message: "Un equipo usado tiene que informar la batería",
  })
  .refine((r) => getModel(r.modelId)?.storagesGb.includes(r.storageGb) ?? true, {
    path: ["storageGb"],
    message: "Capacidad inexistente para ese modelo",
  });

export type InventoryRecord = z.infer<typeof inventoryRecordSchema>;

export interface VisibilityPolicy {
  now: Date;
  /** Vigencia de la confirmación de stock. Pasado este plazo el equipo se oculta. */
  maxAgeHours: number;
}

/** Regla única de publicación. Toda vista pública pasa por acá. */
export function isPubliclyVisible(record: InventoryRecord, policy: VisibilityPolicy): boolean {
  if (!record.published || record.status !== "disponible") return false;
  const ageMs = policy.now.getTime() - new Date(record.confirmedAt).getTime();
  return ageMs <= policy.maxAgeHours * 3_600_000;
}

export function toPublicProduct(record: InventoryRecord): PublicProduct {
  const model = getModel(record.modelId);
  if (!model) throw new Error(`Modelo desconocido: ${record.modelId}`);
  return {
    id: record.id,
    sku: record.sku,
    slug: record.slug,
    modelId: record.modelId,
    storageGb: record.storageGb,
    color: record.color,
    condition: record.condition,
    batteryPct: record.batteryPct,
    cosmetic: record.cosmetic,
    repairHistory: record.repairHistory,
    priceUsd: record.priceUsd,
    warranty: record.warranty,
    description: record.description,
    photos: record.photos,
    delivery: record.delivery,
    featured: record.featured,
    createdAt: record.createdAt,
    confirmedAt: record.confirmedAt,
    modelName: model.name,
    generation: model.generation,
  };
}

export interface InventoryParseResult {
  records: InventoryRecord[];
  errors: { index: number; id: string | null; message: string }[];
}

/** Valida registro por registro: uno roto no tira abajo el catálogo, y los duplicados se descartan. */
export function parseInventory(raw: unknown): InventoryParseResult {
  const rows = z.array(z.unknown()).parse(raw);
  const seen = new Set<string>();
  const result: InventoryParseResult = { records: [], errors: [] };
  rows.forEach((row, index) => {
    const parsed = inventoryRecordSchema.safeParse(row);
    if (!parsed.success) {
      const id = z.object({ id: z.string() }).safeParse(row);
      result.errors.push({
        index,
        id: id.success ? id.data.id : null,
        message: parsed.error.issues.map((i) => `${i.path.join(".") || "registro"}: ${i.message}`).join("; "),
      });
      return;
    }
    const record = parsed.data;
    const keys = [`id:${record.id}`, `sku:${record.sku}`, `slug:${record.slug}`];
    const duplicate = keys.find((key) => seen.has(key));
    if (duplicate) {
      result.errors.push({ index, id: record.id, message: `Duplicado (${duplicate})` });
      return;
    }
    keys.forEach((key) => seen.add(key));
    result.records.push(record);
  });
  return result;
}
