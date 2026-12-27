import { describe, expect, it } from "vitest";
import { demoInventory } from "../../content/demo-inventory";
import { CRITERION_IDS, verdict, winnerOf, type Pair } from "@/domain/compare";
import { parseInventory, toPublicProduct } from "@/domain/inventory";

const products = parseInventory(demoInventory()).records.map(toPublicProduct);
const find = (sku: string) => products.find((p) => p.sku === sku)!;
const pair: Pair = [find("DEMO-002"), find("DEMO-003")]; // iPhone 15 y iPhone 14 Pro

describe("comparador", () => {
  it("sin nada marcado no opina", () => expect(verdict(pair, [])).toBeNull());
  it("dice quién gana en cada punto", () => {
    expect(winnerOf("precio", pair)).toBe(0);
    expect(winnerOf("fotos", pair)).toBe(1);
    expect(winnerOf("pantalla", pair)).toBeNull();
  });
  it("gana el que gana en más de lo marcado y nombra lo que se resigna", () => {
    const v = verdict(pair, ["precio", "fotos", "espacio"])!;
    expect(v.winner).toBe(1);
    expect(v.reasons).toHaveLength(2);
    expect(v.tradeoff).toContain("gastar menos");
  });
  it("no inventa un ganador si empatan", () => {
    expect(verdict(pair, ["precio", "fotos"])!.winner).toBeNull();
    expect(verdict(pair, ["pantalla"])!.title).toBe("En eso son iguales");
    expect(verdict([pair[0], pair[0]], CRITERION_IDS)!.winner).toBeNull();
  });
});
