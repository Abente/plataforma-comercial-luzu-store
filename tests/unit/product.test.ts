import { describe, expect, it } from "vitest";
import inventory from "../../content/inventory.json";
import { demoInventory } from "../../content/demo-inventory";
import { INVENTORY_STATUSES, isPubliclyVisible, parseInventory, toPublicProduct, type InventoryRecord } from "@/domain/inventory";

const now = new Date("2026-12-26T12:00:00Z");
const policy = { now, maxAgeHours: 72 };
const base = parseInventory(demoInventory(now)).records[1] as InventoryRecord;

describe("publicación", () => {
  it("solo muestra el estado disponible", () => {
    const visible = INVENTORY_STATUSES.filter((status) => isPubliclyVisible({ ...base, status }, policy));
    expect(visible).toEqual(["disponible"]);
  });
  it("oculta lo no autorizado para publicar", () => {
    expect(isPubliclyVisible({ ...base, published: false }, policy)).toBe(false);
  });
  it("oculta el equipo cuando vence la confirmación", () => {
    const at = (hours: number) => ({ ...base, confirmedAt: new Date(now.getTime() - hours * 3_600_000).toISOString() });
    expect(isPubliclyVisible(at(71), policy)).toBe(true);
    expect(isPubliclyVisible(at(73), policy)).toBe(false);
  });
  it("no expone estado ni banderas internas", () => {
    const keys = Object.keys(toPublicProduct(base));
    expect(keys).not.toContain("status");
    expect(keys).not.toContain("published");
  });
});

describe("validación de inventario", () => {
  it.each(["costo", "margen", "proveedor", "imei"])("rechaza filas con el dato interno %s", (field) => {
    const { records, errors } = parseInventory([{ ...base, [field]: "x" }]);
    expect(records).toHaveLength(0);
    expect(errors[0]?.id).toBe(base.id);
  });
  it("descarta duplicados por SKU y conserva el resto", () => {
    const { records, errors } = parseInventory([base, { ...base, id: "otro", slug: "otro" }]);
    expect(records).toHaveLength(1);
    expect(errors[0]?.message).toContain("sku");
  });
  it("una fila rota no tira abajo las demás", () => {
    expect(parseInventory([null, { id: "x" }, base]).records).toHaveLength(1);
  });
  it("exige batería en usados y capacidad real del modelo", () => {
    expect(parseInventory([{ ...base, batteryPct: null }]).errors).toHaveLength(1);
    expect(parseInventory([{ ...base, storageGb: 64 }]).errors).toHaveLength(1);
  });
  it("los archivos de inventario del repositorio son válidos", () => {
    expect(parseInventory(inventory).errors).toEqual([]);
    expect(parseInventory(demoInventory()).errors).toEqual([]);
  });
});
