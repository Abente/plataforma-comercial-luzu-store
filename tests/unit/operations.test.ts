import { describe, expect, it } from "vitest";
import { bestFor } from "@/domain/compare";
import { toCsv } from "@/domain/csv";
import { addMonths, dayOf, isDay } from "@/domain/dates";
import { buildKpis, formatDelta, formatKpi, periodRanges, type RawMetrics } from "@/domain/metrics";
import { whatsappNumber } from "@/domain/operations";
import { estimateTradeIn } from "@/domain/quote";
import type { TradeInRequest } from "@/domain/requests";
import { buildContact, contactOrigin, withSelection } from "@/services/contact";
import { hashPassword, verifyPassword } from "@/services/password";

const raw: RawMetrics = {
  salesRevenue: 1000, tradeInValue: 200, salesCost: 700, salesFees: 10, units: 2, tradeIns: 1, repairs: 1, repairRevenue: 100, repairCost: 40,
  expenses: 50, leads: 10, leadsWon: 2, capital: 500, stockUnits: 2, stockDays: 12.4,
};
const kpis = (a: RawMetrics, b: RawMetrics) => Object.fromEntries(buildKpis(a, b, { from: "2026-01-01", to: "2026-01-31" }).map((k) => [k.id, k]));

describe("indicadores", () => {
  it("calcula ganancias y margen", () => {
    const k = kpis(raw, raw);
    expect([k.facturacion!.value, k.bruta!.value, k.neta!.value]).toEqual([1100, 360, 300]);
    expect(formatKpi(k.margen!.value, "porcentaje")).toBe("27,3%");
  });
  it("separa variación relativa de puntos porcentuales", () => {
    const k = kpis({ ...raw, leadsWon: 3 }, raw);
    expect(formatDelta(k.conversion!.delta)).toBe("+10,0 puntos");
    expect(formatDelta(kpis({ ...raw, units: 3 }, raw).vendidos!.delta)).toBe("+50,0%");
  });
  it("sin período anterior no inventa un porcentaje", () => {
    const k = kpis(raw, { ...raw, salesRevenue: 0, repairRevenue: 0 });
    expect(formatDelta(k.facturacion!.delta)).toContain("Sin período anterior");
  });
  it("de una pérdida a una ganancia mejora, no empeora", () => {
    expect(kpis(raw, { ...raw, expenses: 650 }).neta!.delta.value).toBeGreaterThan(0);
  });
  it("compara el mes en curso con los mismos días del anterior", () => {
    expect(periodRanges("mes", "2026-03-31").previous).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodRanges("7d", "2026-01-03")).toEqual({ current: { from: "2025-12-28", to: "2026-01-03" }, previous: { from: "2025-12-21", to: "2025-12-27" } });
  });
});

describe("cotización preliminar", () => {
  const base = {
    modelId: "iphone-13", otherModel: "", storageGb: "128", color: "", batteryPct: "90", batteryUnknown: false, screenMarks: "nada", frameMarks: "nada", backMarks: "nada", screen: "funciona", biometrics: "funciona",
    cameras: "funciona", charging: "funciona", repaired: "no", replacedParts: [], otherIssues: "", desired: "x", name: "Ana", phone: "", instagram: "",
  } as unknown as TradeInRequest;
  const inputs = { value: 300, batteryMin: 80, deductions: { "bateria-con-flex": 60 } };
  it("suma solo lo autorizado", () => {
    expect(estimateTradeIn(base as TradeInRequest, inputs)).toBe(300);
    expect(estimateTradeIn({ ...base, batteryPct: "75" } as TradeInRequest, inputs)).toBe(240);
  });
  it("descuenta la estética que sale de las respuestas", () => {
    const worn = { ...base, frameMarks: "leves" } as TradeInRequest;
    expect(estimateTradeIn(worn, { ...inputs, deductions: { "detalles-leves": 30 } })).toBe(270);
    expect(estimateTradeIn(worn, inputs)).toBeNull();
  });
  it("sin tabla, sin descuento cargado o con dudas pasa a una persona", () => {
    const ok = base as TradeInRequest;
    expect(estimateTradeIn(ok, null)).toBeNull();
    expect(estimateTradeIn(ok, { ...inputs, value: null })).toBeNull();
    expect(estimateTradeIn({ ...ok, screen: "falla" } as TradeInRequest, inputs)).toBeNull();
    expect(estimateTradeIn({ ...ok, batteryPct: "", batteryUnknown: true } as TradeInRequest, inputs)).toBeNull();
    expect(estimateTradeIn({ ...ok, repaired: "si" } as TradeInRequest, inputs)).toBeNull();
  });
});

describe("piezas sueltas", () => {
  it("arma el número de WhatsApp o avisa que no puede", () => {
    for (const v of ["11 2345 6789", "+54 9 11 2345-6789", "011 15 2345 6789", "11 15 2345 6789"]) expect(whatsappNumber(v)).toBe("5491123456789");
    expect(whatsappNumber("2345 6789")).toBeNull();
    expect(whatsappNumber(null)).toBeNull();
  });
  it("neutraliza fórmulas en las planillas", () => {
    expect(toCsv(["a"], [["=1+1"], ['di"jo'], [5], [null]])).toBe('\uFEFF"a"\r\n"\'=1+1"\r\n"di""jo"\r\n5\r\n\r\n');
  });
  it("las fechas son las de Argentina", () => {
    expect(dayOf(new Date("2026-01-01T02:00:00Z"))).toBe("2025-12-31");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(isDay("2026-02-30")).toBe(false);
  });
  it("comparar menos de dos equipos no recomienda", () => expect(bestFor([], "redes-y-fotos")).toBeNull());
  it("la contraseña se verifica y no se guarda en texto", async () => {
    const stored = await hashPassword("una-clave-larga");
    expect(stored).not.toContain("una-clave");
    expect(await verifyPassword("una-clave-larga", stored)).toBe(true);
    expect(await verifyPassword("otra-clave", stored)).toBe(false);
    expect(await verifyPassword("otra-clave", undefined)).toBe(false);
  });
  it("suma el equipo elegido solo a los mensajes generales", () => {
    const selection = { sku: "SKU-1", slug: "x", title: "iPhone 15 128 GB", detail: "negro, usado", priceUsd: 1, photo: undefined } as never;
    const general = buildContact({ whatsapp: "5491123456789", instagram: "x" }, "Hola!\n\nRef: web-pie");
    const out = withSelection(general, selection);
    expect(out.message).toContain("Me interesa: iPhone 15 128 GB");
    expect(decodeURIComponent(out.href)).toContain("Ref: SKU-1 · web-pie");
    expect(contactOrigin(out.message)).toEqual({ origin: "pie", sku: "SKU-1" });
    const specific = buildContact({ whatsapp: null, instagram: "x" }, "Hola!\n\nRef: C-ABCDEF · web-canje");
    expect(withSelection(specific, selection)).toBe(specific);
  });
});
