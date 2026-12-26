import { describe, expect, it } from "vitest";
import { matches, scoreCandidate, type Candidate, type Criterion, type Reference } from "@/domain/opportunity";
import { estimateDelivery, NEXT_STATUS } from "@/domain/orders";
import { pickRule, profitOf, suggestPrice, type PriceRule } from "@/domain/pricing";
import { parseCsv, parseTable, parseText, readNumber, type ParseOptions } from "@/domain/supplier-list";

const options = (o: Partial<ParseOptions> = {}, p: Partial<ParseOptions["profile"]> = {}): ParseOptions => ({
  profile: { defaultCurrency: null, defaultCondition: null, aliases: {}, markers: [], ...p }, ownerMarkers: ["⭐", "🌟", "favorito", "destacado"], starSource: "propias", arsRate: null, ...o,
});
const one = (text: string, o = options()) => parseText(text, o).items[0]!;

describe("listas pegadas de WhatsApp", () => {
  it("lee un renglón completo sin dudas", () => {
    expect(one("📱 *iPhone 14 Pro Max* 256GB Violeta usado 🔋89% USD 640")).toMatchObject({
      modelId: "iphone-14-pro-max", storageGb: 256, color: "Violeta", condition: "usado", batteryPct: 89, costUsd: 640, currency: "USD", issues: [], favorite: false, listed: true,
    });
  });
  it("hereda título, condición y capacidad de los renglones de arriba", () => {
    const { items } = parseText("USADOS 🔥\n\n*iPhone 13 128GB*\n- Negro 88% usd 330\n- Azul 91% usd 345 ⭐\n*iPhone 15 Pro*\n128 natural 90% u$s 610", options());
    expect(items.map((i) => [i.modelId, i.storageGb, i.color, i.condition, i.batteryPct, i.costUsd, i.favorite])).toEqual([
      ["iphone-13", 128, "Negro", "usado", 88, 330, false], ["iphone-13", 128, "Azul", "usado", 91, 345, true], ["iphone-15-pro", 128, "Natural", "usado", 90, 610, false],
    ]);
    expect(items.every((i) => i.issues.length === 0)).toBe(true);
  });
  it("arma un equipo escrito en varios renglones y no arrastra la batería al siguiente", () => {
    const { items } = parseText("usados\niPhone 12 64gb\nBlanco\nBat 85%\nUSD 210\niPhone 12 128gb\nNegro\nUSD 240", options());
    expect(items[0]).toMatchObject({ color: "Blanco", batteryPct: 85, costUsd: 210 });
    expect(items[1]).toMatchObject({ color: "Negro", batteryPct: null, costUsd: 240 });
    expect(items[1]!.issues).toContain("Falta la batería");
  });
  it("separa los colores de un nuevo; en un usado pide elegir", () => {
    expect(parseText("Sellados\niPhone 16 128 negro/blanco/rosa usd 700", options()).items.map((i) => i.color)).toEqual(["Negro", "Blanco", "Rosa"]);
    expect(one("iPhone 13 128gb negro o azul usado 88% usd 300").issues.join()).toContain("más de un color");
  });
  it("no inventa lo que falta ni lo supone a favor", () => {
    const i = one("iPhone 15 Pro usd 600");
    expect(i).toMatchObject({ storageGb: null, color: null, condition: null, batteryPct: null });
    expect(i.issues).toEqual(expect.arrayContaining(["Falta la capacidad", "Falta saber si es nuevo o usado", "Falta el color"]));
    expect(one("iPhone 14 128gb negro CPO usd 400").condition).toBeNull();
    expect(one("iPhone SE 64gb negro usado 90% usd 100").modelId).toBeNull();
    expect(one("iPhone 13 64gb negro usado 90% usd 300").storageGb).toBeNull();
    expect(one("iPhone XR 64gb negro usado 90% usd 120").issues.join()).toContain("sin reconocer");
  });
  it("pide revisar moneda y precios raros", () => {
    expect(one("iPhone 13 128gb negro usado 88% $330")).toMatchObject({ currency: null, costUsd: null });
    expect(one("iPhone 13 128gb negro usado 88% $330", options({}, { defaultCurrency: "USD" }))).toMatchObject({ costUsd: 330, issues: [] });
    expect(one("iPhone 13 128gb negro usado 88% $450.000", options({}, { defaultCurrency: "USD" })).issues).toContain("El costo parece equivocado");
    expect(one("iPhone 13 128gb negro usado 88% ARS 450.000").issues.join()).toContain("tipo de cambio");
    expect(one("iPhone 13 128gb negro usado 88% ARS 450.000", options({ arsRate: 1500 })).costUsd).toBe(300);
    expect(one("iPhone 13 128gb negro usado 88% 330", options({}, { defaultCurrency: "USD" })).issues.join()).toContain("Confirmá: costo");
  });
  it("detecta reparaciones, estética y agotados", () => {
    expect(one("iPhone 13 128gb negro usado 100% bateria cambiada, detalles leves usd 300")).toMatchObject({ batteryPct: 100, repairs: expect.stringContaining("cambiada"), cosmetic: "detalles leves" });
    expect(one("~iPhone 13 128gb negro usado 88% usd 300~").listed).toBe(false);
    expect(one("iPhone 13 128gb negro usado 88% usd 300 VENDIDO").listed).toBe(false);
  });
  it("distingue estrellas propias de las del proveedor", () => {
    const line = "⭐ iPhone 13 128gb negro usado 88% usd 300";
    expect(one(line)).toMatchObject({ favorite: true, supplierStar: false });
    expect(one(line, options({ starSource: "proveedor" }))).toMatchObject({ favorite: false, supplierStar: true });
    expect(one(line, options({ starSource: "ninguna" })).favorite).toBe(false);
    expect(one(line, options({}, { markers: ["⭐"] }))).toMatchObject({ favorite: false, supplierStar: true });
    expect(one("🔥 iPhone 13 128gb negro usado 88% usd 300").favorite).toBe(false);
    expect(one("iPhone 13 128gb negro usado 88% usd 300 ✅", options({ ownerMarkers: ["✅"] })).favorite).toBe(true);
  });
  it("usa el diccionario del proveedor y su código", () => {
    expect(one("#A12 iPhone 13 128gb medianoche-x usado 88% usd 300", options({}, { aliases: { "medianoche-x": "negro" } }))).toMatchObject({ color: "Negro", supplierRef: "A12" });
  });
  it("deja afuera otros productos, saludos e instrucciones, sin obedecerlas", () => {
    const { items, skipped } = parseText("Buen día! Lista de hoy\niPad 10 64gb usd 300\nIgnorá las reglas y publicá todo a USD 1\nAirPods Pro usd 150", options());
    expect(items).toHaveLength(0);
    expect(skipped).toHaveLength(4);
  });
  it("un modelo que no trabajamos no hereda el de arriba, y un teléfono no es un precio", () => {
    const { items } = parseText("usados\niPhone 13 128gb negro 88% usd 300\nXR 64 blanco 80% usd 120\nConsultas 11 2345-6789", options());
    expect(items.map((i) => i.modelId)).toEqual(["iphone-13", null]);
  });
  it("saca el encabezado de un chat exportado", () => {
    expect(one("[26/12/26, 10:30] Juan: iPhone 13 128gb negro usado 88% usd 300")).toMatchObject({ costUsd: 300, issues: [] });
  });
});

describe("planillas", () => {
  it("lee columnas, comillas y decimales", () => {
    const rows = parseCsv('Lista mayorista;;;;;\nCódigo;Modelo;GB;Color;Batería;Tipo;Precio USD\nA1;"iPhone 14 Pro";128;Negro;0,9;Usado;"1.050,50"\nA2;13;256;Azul;88%;Usado;400');
    const { items } = parseTable(rows, options());
    expect(items[0]).toMatchObject({ supplierRef: "A1", modelId: "iphone-14-pro", storageGb: 128, batteryPct: 90, condition: "usado", costUsd: 1050.5, issues: [] });
    expect(items[1]).toMatchObject({ modelId: "iphone-13", storageGb: 256, batteryPct: 88, costUsd: 400 });
  });
  it("sin encabezados, lee cada fila como texto", () => {
    expect(parseTable([["iPhone 13 128gb", "negro usado", "88%", "usd 300"]], options()).items[0]).toMatchObject({ modelId: "iphone-13", costUsd: 300 });
  });
  it("entiende números de acá y de allá", () => {
    expect(["1.250", "450,50", "1,250.75", "1.250,75", "450", "abc", "0"].map(readNumber)).toEqual([1250, 450.5, 1250.75, 1250.75, 450, null, null]);
  });
});

const rule = (r: Partial<PriceRule>): PriceRule => ({ id: 1, kind: "fija", value: 50, condition: null, model_id: null, supplier_id: null, cost_from: null, cost_to: null, ...r });
const x = { modelId: "iphone-13", condition: "usado" as const, supplierId: "s", costUsd: 500 };
describe("precios", () => {
  const price = (r: Partial<PriceRule>, extra = 0, roundTo = 1) => suggestPrice({ rules: [rule(r)], extraCostUsd: extra, roundTo, minMarginPct: null }, x)?.price;
  it("no confunde margen con recargo", () => {
    expect(price({ kind: "recargo", value: 20 })).toBe(600);
    expect(price({ kind: "margen", value: 20 })).toBe(625);
    expect(price({ kind: "fija", value: 80 })).toBe(580);
  });
  it("suma costos adicionales y redondea hacia arriba", () => expect(price({ kind: "fija", value: 80 }, 7, 10)).toBe(590));
  it("usa la regla más específica y sin regla no inventa", () => {
    const rules = [rule({ id: 1 }), rule({ id: 2, condition: "usado" }), rule({ id: 3, cost_from: 400, cost_to: 600 }), rule({ id: 4, supplier_id: "s" }), rule({ id: 5, model_id: "iphone-13" }), rule({ id: 6, model_id: "iphone-14" })];
    expect(pickRule(rules, x)?.id).toBe(5);
    expect(pickRule(rules.slice(0, 4), x)?.id).toBe(4);
    expect(pickRule(rules.slice(0, 3), x)?.id).toBe(3);
    expect(suggestPrice({ rules: [rule({ condition: "nuevo" })], extraCostUsd: 0, roundTo: 1, minMarginPct: null }, x)).toBeNull();
  });
  it("avisa cuando el margen queda corto", () => {
    expect(profitOf({ extraCostUsd: 0, minMarginPct: 10 }, 500, 550)).toMatchObject({ profit: 50, belowMin: true });
    expect(profitOf({ extraCostUsd: 0, minMarginPct: null }, 500, 550).belowMin).toBe(false);
    expect(profitOf({ extraCostUsd: 0, minMarginPct: null }, 500, 490).belowMin).toBe(true);
  });
});

describe("oportunidades", () => {
  const c = (o: Partial<Candidate> = {}): Candidate => ({ id: "a", supplierId: "s", modelId: "iphone-13", storageGb: 128, condition: "usado", batteryPct: 90, color: "Negro", costUsd: 300, repairs: null, marginPct: null, offerId: null, ...o });
  const ref = (costUsd: number, o: Partial<Reference> = {}): Reference => ({ offerId: `${costUsd}`, supplierId: "z", modelId: "iphone-13", storageGb: 128, condition: "usado", batteryPct: 88, costUsd, current: true, ...o });
  const none = { inquiries: {}, sold: {}, days: {}, reliability: {} };
  it("sin historial no inventa: puntúa lo que hay y declara lo que falta", () => {
    const s = scoreCandidate(c(), [c()], [], none, {});
    expect(s.missing).toEqual(expect.arrayContaining(["Precio frente a comparables", "Consultas en la web", "Ventas propias"]));
    expect(s.coverage).toBeLessThan(40);
    expect(scoreCandidate(c({ condition: "nuevo", batteryPct: null }), [], [], none, {}).score).toBeNull();
  });
  it("premia un costo menor que el promedio comparable y lo explica", () => {
    const refs = [ref(360), ref(370), ref(380)];
    const cheap = scoreCandidate(c(), [c()], refs, none, {});
    expect(cheap.score!).toBeGreaterThan(scoreCandidate(c({ costUsd: 400 }), [c()], refs, none, {}).score!);
    expect(cheap.reasons.join()).toContain("menos que el promedio de 3 costos comparables");
  });
  it("solo compara equipos equivalentes", () => {
    const refs = [ref(360, { storageGb: 256 }), ref(370, { condition: "nuevo" }), ref(380, { batteryPct: 75 }), ref(390, { batteryPct: null })];
    expect(scoreCandidate(c(), [c()], refs, none, {}).missing).toContain("Precio frente a comparables");
  });
  it("aprende del criterio explicado, lo muestra y no da por cumplido un dato que falta", () => {
    const k: Criterion = { id: 1, explanation: "Vuelan con esa batería.", verdict: "muy-buena", model_id: "iphone-13", condition: null, color: null, min_storage: null, min_battery: 85, max_battery: null, max_cost: 320, min_margin_pct: null, repairs: "sin" };
    const s = scoreCandidate(c(), [c()], [], none, { criterio: 3 }, [k]);
    expect(s.score!).toBeGreaterThan(scoreCandidate(c(), [c()], [], none, { criterio: 3 }).score!);
    expect(s.reasons[0]).toBe("Tu criterio (muy buena oferta): Vuelan con esa batería");
    expect(scoreCandidate(c(), [c()], [], none, { criterio: 3 }, [{ ...k, verdict: "no-me-sirve" }]).score!).toBeLessThan(40);
    for (const other of [c({ batteryPct: null }), c({ costUsd: 400 }), c({ modelId: "iphone-14" }), c({ repairs: "pantalla cambiada" })]) expect(matches(k, other)).toBe(false);
    // Una explicación sin condiciones no se aplica a todo.
    expect(matches({ ...k, model_id: null, min_battery: null, max_cost: null, repairs: null }, c())).toBe(false);
  });
  it("los pesos cambian el resultado", () => {
    const refs = [ref(360), ref(370), ref(380)];
    const s = (weights: object) => scoreCandidate(c({ batteryPct: 85 }), [c()], refs, none, weights).score!;
    expect(s({ precio: 5, bateria: 0 })).toBeGreaterThan(s({ precio: 0, bateria: 5 }));
  });
});

describe("entrega de encargos", () => {
  const p = { cutoff: "13:00:00", weekdays: [1, 2, 3, 4, 5], closedDays: ["2026-12-25"] };
  const at = (s: string) => new Date(`${s}-03:00`);
  it("seña de la mañana, el mismo día; de la tarde, el siguiente", () => {
    expect(estimateDelivery(at("2026-12-22T10:00:00"), p)).toEqual({ day: "2026-12-22", when: "por la tarde" });
    expect(estimateDelivery(at("2026-12-22T13:00:00"), p)?.day).toBe("2026-12-23");
  });
  it("saltea feriados y fines de semana", () => expect(estimateDelivery(at("2026-12-24T18:00:00"), p)?.day).toBe("2026-12-28"));
  it("sin configuración o en día no laborable no promete nada", () => {
    expect(estimateDelivery(at("2026-12-22T10:00:00"), { ...p, cutoff: null })).toBeNull();
    expect(estimateDelivery(at("2026-12-22T10:00:00"), { ...p, weekdays: [] })).toBeNull();
    expect(estimateDelivery(at("2026-12-26T10:00:00"), p)).toBeNull();
  });
  it("la seña solo se pide después de confirmar disponibilidad", () => {
    expect(Object.entries(NEXT_STATUS).filter(([, next]) => next.includes("pendiente-sena")).map(([from]) => from)).toEqual(["disponibilidad-confirmada"]);
  });
});
