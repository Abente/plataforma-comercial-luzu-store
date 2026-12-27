import { describe, expect, it } from "vitest";
import { demoInventory } from "../../content/demo-inventory";
import { recommend } from "@/domain/advisor";
import { applyFilters, countActiveFilters, parseFilters } from "@/domain/catalog-filters";
import { isPubliclyVisible, parseInventory, toPublicProduct } from "@/domain/inventory";
import type { AdvisorRequest } from "@/domain/requests";

const products = parseInventory(demoInventory())
  .records.filter((r) => isPubliclyVisible(r, { now: new Date(), maxAgeHours: 72 }))
  .map(toPublicProduct);

describe("filtros", () => {
  it("combina criterios y ordena por precio", () => {
    const result = applyFilters(products, parseFilters({ condicion: "usado", precioMax: "700", orden: "precio-asc" }));
    expect(result.map((p) => p.priceUsd)).toEqual([333, 555, 666]);
  });
  it("ignora parámetros inválidos y vacíos", () => {
    const filters = parseFilters({ condicion: "roto", precioMax: "abc", modelo: "", orden: "x" });
    expect(countActiveFilters(filters)).toBe(0);
    expect(applyFilters(products, filters)).toHaveLength(products.length);
  });
  it("la batería mínima no excluye equipos nuevos", () => {
    const result = applyFilters(products, parseFilters({ bateriaMin: "95" }));
    expect(result.some((p) => p.condition === "nuevo")).toBe(true);
    expect(result.every((p) => p.batteryPct === null || p.batteryPct >= 95)).toBe(true);
  });
});

describe("asesor", () => {
  const req: AdvisorRequest = {
    budgetUsd: "800", use: "uso-diario", camera: "media", battery: "media",
    condition: "indistinto", minStorageGb: "0", hasTradeIn: "no",
  };
  it("nunca supera el presupuesto sin canje, ni las tres opciones", () => {
    const picks = recommend(products, req);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.length).toBeLessThanOrEqual(3);
    expect(picks.every((r) => r.product.priceUsd <= 800)).toBe(true);
  });
  it("con canje puede superarlo, y lo avisa", () => {
    const over = recommend(products, { ...req, hasTradeIn: "si" }, 10).filter((r) => r.priceDelta > 0);
    expect(over.length).toBeGreaterThan(0);
    expect(over.every((r) => r.cons.some((c) => c.includes("Supera tu presupuesto")))).toBe(true);
  });
  it("prioriza cámara o batería según lo pedido", () => {
    expect(recommend(products, { ...req, camera: "mucha", battery: "poca" })[0].product.modelId).toBe("iphone-14-pro");
    expect(recommend(products, { ...req, camera: "poca", battery: "mucha" })[0].product.modelId).toBe("iphone-16-plus");
  });
  it("no recomienda nada si nada cumple", () => {
    expect(recommend(products, { ...req, budgetUsd: "100" })).toEqual([]);
  });
});
