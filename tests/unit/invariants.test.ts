import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { demoInventory } from "../../content/demo-inventory";
import { recommend } from "@/domain/advisor";
import { applyFilters, NEEDS, parseFilters, SORTS } from "@/domain/catalog-filters";
import { CRITERIA, CRITERION_IDS, verdict, winnerOf, type Pair } from "@/domain/compare";
import { toCsv } from "@/domain/csv";
import { addDays, addMonths, isDay, weekdayOf } from "@/domain/dates";
import { INVENTORY_STATUSES, isPubliclyVisible, parseInventory, toPublicProduct } from "@/domain/inventory";
import { IPHONE_MODELS } from "@/domain/iphone-models";
import { formatDelta, formatKpi, PERIODS, periodRanges } from "@/domain/metrics";
import { whatsappNumber } from "@/domain/operations";
import { scoreCandidate, type Candidate } from "@/domain/opportunity";
import { CLOSED_ORDER, estimateDelivery, NEXT_STATUS, nextStatuses, type OrderStatus } from "@/domain/orders";
import { pickRule, profitOf, suggestPrice, type PriceRule } from "@/domain/pricing";
import { DEDUCTIONS, estimateTradeIn } from "@/domain/quote";
import { COSMETIC, cosmeticOf, MARKS, visitDays, visitTimes, WORKS, type AdvisorRequest, type TradeInRequest } from "@/domain/requests";
import { missingFields, parseCsv, parseTable, parseText, readNumber, toTsv, type ParseOptions } from "@/domain/supplier-list";
import { buildContact, contactOrigin, withSelection } from "@/services/contact";

/**
 * Dos clases de prueba, y no son lo mismo:
 * - "Demostrado": el dominio es finito y se recorre entero.
 * - "Propiedad": se buscan contraejemplos al azar. Que no aparezcan es evidencia, no demostración.
 * Los casos marcados "error corregido" fueron contraejemplos reales.
 */
const records = parseInventory(demoInventory()).records;
const products = records.map(toPublicProduct);
const pairs = products.flatMap((a) => products.map((b) => [a, b] as Pair));
const cents = (min: number, max: number) => fc.integer({ min: min * 100, max: max * 100 }).map((n) => n / 100);
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const options = (o: Partial<ParseOptions> = {}, p: Partial<ParseOptions["profile"]> = {}): ParseOptions => ({
  profile: { defaultCurrency: null, defaultCondition: null, aliases: {}, markers: [], ...p }, ownerMarkers: ["⭐"], starSource: "propias", arsRate: null, ...o,
});
const text = fc.string({ unit: "grapheme", maxLength: 80 });

describe("demostrado por enumeración", () => {
  it("turnos: de lunes a sábado, dentro del horario, cada media hora y nunca en domingo (10 años)", () => {
    for (const day of days("2026-01-01", 3653)) {
      const times = visitTimes(day);
      const closes = [0, 18, 18, 18, 18, 18, 13][weekdayOf(day)]!;
      expect(times).toHaveLength(closes ? (closes - 10) * 2 : 0);
      times.forEach((t, i) => {
        const [h, m] = t.split(":").map(Number) as [number, number];
        if (h * 60 + m !== 600 + i * 30 || h * 60 + m + 30 > closes * 60) throw new Error(`${day} ${t}`);
      });
      expect(visitDays(day)).toHaveLength(6);
    }
  });

  it("estado estético: es la peor respuesta, y empeorar una nunca lo mejora (64 combinaciones)", () => {
    for (const a of MARKS) for (const b of MARKS) for (const c of MARKS) {
      const level = COSMETIC.indexOf(cosmeticOf({ screenMarks: a, frameMarks: b, backMarks: c })!);
      expect(level).toBe(Math.max(...[a, b, c].map((m) => MARKS.indexOf(m))));
    }
  });

  it("comparador: el orden no cambia al ganador y nunca se nombra un ahorro de cero (todos los pares × 128 elecciones)", () => {
    for (const [a, b] of pairs) for (let mask = 1; mask < 2 ** CRITERION_IDS.length; mask++) {
      const wants = CRITERION_IDS.filter((_, i) => mask & (1 << i));
      const [there, back] = [verdict([a, b], wants)!, verdict([b, a], wants)!];
      if (there.winner === null ? back.winner !== null : back.winner !== 1 - there.winner) throw new Error(`${a.sku} ${b.sku} ${wants.join()}`);
      if (there.reasons.length === 0) throw new Error("veredicto sin motivo");
    }
  });

  it("publicación: solo «disponible», autorizado y vigente (6 estados × 2 × 2)", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    for (const status of INVENTORY_STATUSES) for (const published of [true, false]) for (const age of [71, 73]) {
      const record = { ...records[0]!, status, published, confirmedAt: new Date(now.getTime() - age * 3_600_000).toISOString() };
      expect(isPubliclyVisible(record, { now, maxAgeHours: 72 })).toBe(status === "disponible" && published && age === 71);
    }
  });

  it("indicadores: el período anterior nunca se pisa con el actual ni dura más (10 años × 5 períodos)", () => {
    for (const day of days("2024-01-01", 3653)) for (const period of PERIODS) {
      const { current, previous } = periodRanges(period, day);
      const length = (r: { from: string; to: string }) => (Date.parse(r.to) - Date.parse(r.from)) / 86_400_000;
      if (!(previous.from <= previous.to && previous.to < current.from && current.to === day)) throw new Error(`${period} ${day}`);
      if (length(previous) > length(current) + 1) throw new Error(`${period} ${day}: dura más`);
    }
  });

  describe("encargos", () => {
    const statuses = Object.keys(NEXT_STATUS) as OrderStatus[];
    const sql = readFileSync("supabase/migrations/20261227100000_abastecimiento.sql", "utf8");
    it("la web ofrece exactamente los pasos que la base conoce", () => {
      const inDatabase = JSON.parse(/v_next jsonb := '(\{[\s\S]*?\})';/.exec(sql)![1]!) as Record<string, string[]>;
      expect(Object.fromEntries(statuses.filter((s) => NEXT_STATUS[s].length > 0).map((s) => [s, NEXT_STATUS[s]]))).toEqual(inDatabase);
    });
    it("no se compra sin seña ni se pide seña sin confirmar disponibilidad, por ningún camino", () => {
      type State = { status: OrderStatus; deposit: boolean; unit: boolean; confirmed: boolean };
      const seen = new Map<string, State>();
      const queue: State[] = [{ status: "solicitud", deposit: false, unit: false, confirmed: false }];
      const exits = new Map<string, string[]>();
      while (queue.length > 0) {
        const s = queue.pop()!;
        const key = JSON.stringify(s);
        if (seen.has(key)) continue;
        seen.set(key, s);
        const next = nextStatuses({ status: s.status, deposit_usd: s.deposit ? 1 : null, unit_id: s.unit ? "u" : null }).map((to): State => {
          if (to === "pedido-realizado") expect(s.deposit && !s.unit).toBe(true);
          if (to === "pendiente-sena") expect(s.confirmed).toBe(true);
          return { status: to, deposit: s.deposit || to === "sena-acreditada", unit: s.unit || to === "recibido", confirmed: to === "disponibilidad-confirmada" || (to !== "verificando" && s.confirmed) };
        });
        // La venta entrega el equipo: es la única salida que no pasa por un botón.
        if (s.status === "listo-para-retirar") next.push({ ...s, status: "entregado" });
        exits.set(key, next.map((n) => JSON.stringify(n)));
        queue.push(...next);
      }
      expect(new Set([...seen.values()].map((s) => s.status))).toEqual(new Set(statuses));
      // Desde cualquier situación alcanzable se puede cerrar el encargo.
      const closes = new Set([...seen].filter(([, s]) => CLOSED_ORDER.includes(s.status)).map(([k]) => k));
      for (let grew = true; grew;) {
        grew = false;
        for (const [k, to] of exits) if (!closes.has(k) && to.some((t) => closes.has(t))) { closes.add(k); grew = true; }
      }
      expect(closes.size).toBe(seen.size);
    });
  });
});

describe("plata", () => {
  const rule = fc.record({
    kind: fc.constantFrom("fija", "recargo", "margen"), value: cents(1, 90), condition: fc.constantFrom(null, "nuevo", "usado"),
    model_id: fc.constantFrom(null, "iphone-15"), supplier_id: fc.constantFrom(null, "a"), cost_from: fc.constantFrom(null, 100), cost_to: fc.constantFrom(null, 900),
  });
  const rules = fc.array(rule, { maxLength: 8 }).map((list) => list.map((r, id) => ({ ...r, id }) as PriceRule));
  const subject = fc.record({ costUsd: cents(1, 3000), modelId: fc.constantFrom(null, "iphone-15"), condition: fc.constantFrom("nuevo" as const, "usado" as const), supplierId: fc.constantFrom("a", "b") });

  it("propiedad: el precio cubre el costo, es múltiplo del redondeo y no baja si sube el costo", async () => {
    await fc.assert(fc.property(rules, subject, cents(0, 50), fc.constantFrom(1, 5, 10, 50), cents(0, 500), (list, x, extraCostUsd, roundTo, more) => {
      const policy = { rules: list, extraCostUsd, roundTo, minMarginPct: null };
      const a = suggestPrice(policy, x);
      if (!a) return;
      expect(a.price % roundTo).toBe(0);
      expect(a.price).toBeGreaterThan(x.costUsd + extraCostUsd);
      const same = suggestPrice({ ...policy, rules: [{ ...a.rule, cost_from: null, cost_to: null }] }, { ...x, costUsd: x.costUsd + more })!;
      expect(same.price).toBeGreaterThanOrEqual(a.price);
    }));
  });
  it("propiedad: la regla elegida no depende del orden de carga en pantalla", async () => {
    await fc.assert(fc.property(rules, subject, (list, x) => { expect(pickRule([...list].reverse(), x)).toEqual(pickRule(list, x)); }));
  });
  it("error corregido: un margen igual al mínimo no avisa (todos los enteros de 1 a 99)", () => {
    for (let min = 1; min < 100; min++) for (const price of [100, 200, 500, 1000]) {
      expect(profitOf({ extraCostUsd: 0, minMarginPct: min }, price - (price * min) / 100, price).belowMin).toBe(false);
      expect(profitOf({ extraCostUsd: 0, minMarginPct: min }, price - (price * min) / 100 + 0.01, price).belowMin).toBe(true);
    }
  });

  const answers = fc.record({
    modelId: fc.constant("iphone-13"), storageGb: fc.constantFrom("128", "no-se"), batteryUnknown: fc.boolean(), batteryPct: fc.integer({ min: 1, max: 100 }).map(String),
    screenMarks: fc.constantFrom(...MARKS), frameMarks: fc.constantFrom(...MARKS), backMarks: fc.constantFrom(...MARKS),
    screen: fc.constantFrom(...WORKS), biometrics: fc.constantFrom(...WORKS), cameras: fc.constantFrom(...WORKS), charging: fc.constantFrom(...WORKS), repaired: fc.constantFrom("no", "si", "no-se"), otherIssues: fc.constantFrom("", "algo"),
  }).map((r) => r as unknown as TradeInRequest);
  const inputs = fc.record({ value: cents(1, 1500), batteryMin: fc.integer({ min: 1, max: 100 }), deductions: fc.record(Object.fromEntries(DEDUCTIONS.map((d) => [d, cents(0, 400)])), { requiredKeys: [] }) });
  it("propiedad y error corregido: la toma es un entero entre 1 y el valor de tabla, o la ve una persona", async () => {
    await fc.assert(fc.property(answers, inputs, (r, i) => {
      const total = estimateTradeIn(r, i);
      if (total === null) return;
      expect(Number.isInteger(total) && total >= 1 && total <= i.value).toBe(true);
      expect(r.batteryUnknown || r.repaired !== "no" || r.otherIssues !== "" || [r.screen, r.biometrics, r.cameras, r.charging].includes("no-se")).toBe(false);
    }), { numRuns: 3000 });
    const almost = { modelId: "iphone-13", storageGb: "128", batteryUnknown: false, batteryPct: "90", screenMarks: "nada", frameMarks: "nada", backMarks: "nada", screen: "falla", biometrics: "funciona", cameras: "funciona", charging: "funciona", repaired: "no", otherIssues: "" } as unknown as TradeInRequest;
    expect(estimateTradeIn(almost, { value: 100, batteryMin: 80, deductions: { pantalla: 99.5 } })).toBeNull();
  });
  it("propiedad y error corregido: si dos precios se ven iguales, el comparador los da empatados", async () => {
    await fc.assert(fc.property(cents(1, 3000), cents(1, 3000), (x, y) => {
      const pair: Pair = [{ ...products[0]!, priceUsd: x }, { ...products[1]!, priceUsd: y }];
      expect(winnerOf("precio", pair) === null).toBe(CRITERIA.precio.show(pair[0]) === CRITERIA.precio.show(pair[1]));
    }));
  });
  it("propiedad y error corregido: un cero nunca lleva signo", async () => {
    await fc.assert(fc.property(fc.double({ min: -2, max: 2, noNaN: true }), (value) => {
      expect(formatDelta({ kind: "puntos", value })).not.toMatch(/^[+−-]0,0 /);
      expect(formatKpi(value, "usd")).not.toBe("USD -0");
    }));
  });
});

describe("listas de proveedores", () => {
  const phone = fc.constantFrom(...IPHONE_MODELS.filter((m) => !m.id.includes("-se-"))).chain((m) => fc.record({ model: fc.constant(m), gb: fc.constantFrom(...m.storagesGb), battery: fc.integer({ min: 60, max: 100 }), cost: fc.integer({ min: 100, max: 4999 }), color: fc.constantFrom("Negro", "Blanco", "Azul") }));
  const size = (gb: number) => (gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`);

  it("propiedad: un renglón completo se lee igual que se escribió, para cualquier modelo", async () => {
    await fc.assert(fc.property(phone, (p) => {
      expect(parseText(`${p.model.name} ${size(p.gb)} ${p.color} usado ${p.battery}% USD ${p.cost}`, options()).items).toMatchObject([{ modelId: p.model.id, storageGb: p.gb, color: p.color, condition: "usado", batteryPct: p.battery, costUsd: p.cost, issues: [] }]);
    }), { numRuns: 1000 });
  });
  it("propiedad: ningún texto la rompe, y todo dato que falta queda avisado", async () => {
    const word = fc.constantFrom("iphone", "15", "pro", "256", "1tb", "usado", "nuevo", "sellado", "89%", "usd", "$", "640", "1.250", "negro", "azul", "\n", "⭐", "cambiada", "bateria", "sin stock", "ars", "#a1");
    const messy = fc.array(fc.oneof({ weight: 5, arbitrary: word }, text), { maxLength: 40 }).map((w) => w.join(" "));
    await fc.assert(fc.property(messy, fc.constantFrom(null, 1000), (raw, arsRate) => {
      for (const item of parseText(raw, options({ arsRate })).items) {
        if (missingFields(item).length > 0) expect(item.issues).not.toEqual([]);
        if (item.modelId && item.storageGb) expect(IPHONE_MODELS.find((m) => m.id === item.modelId)!.storagesGb).toContain(item.storageGb);
        if (item.batteryPct !== null) expect(item.batteryPct >= 1 && item.batteryPct <= 100).toBe(true);
      }
    }), { numRuns: 3000 });
  });

  const cell = fc.oneof(text, fc.constantFrom('"', 'a"b', "a, b, c, d", "x;y;z", '"abierta', "1.250,50")).map((s) => s.replace(/[\t\r\n\ufeff]+/g, " "));
  const table = fc.integer({ min: 2, max: 5 }).chain((n) => fc.array(fc.array(cell, { minLength: n, maxLength: n }), { minLength: 1, maxLength: 20 })).map((rows) => rows.filter((r) => r.some((c) => c.trim())));
  it("propiedad y error corregido: guardar una planilla y volver a leerla no cambia nada", async () => {
    await fc.assert(fc.property(table, (rows) => { expect(parseCsv(toTsv(rows))).toEqual(rows); }), { numRuns: 2000 });
  });
  it("propiedad y error corregido: lo que exporta el panel se puede volver a leer", async () => {
    const safe = table.map((rows) => rows.map((r) => r.map((c) => c.replace(/^[=+\-@]+/, ""))).filter((r) => r.some((c) => c.trim())));
    await fc.assert(fc.property(safe, (rows) => { if (rows.length > 0) expect(parseCsv(toCsv(rows[0]!, rows.slice(1)))).toEqual(rows); }), { numRuns: 2000 });
  });
  it("propiedad: ninguna celda exportada empieza como fórmula", async () => {
    await fc.assert(fc.property(fc.constantFrom("=", "+", "-", "@"), text, (first, rest) => { expect(toCsv(["x"], [[first + rest]])).toContain(`"'${first}`); }));
  });

  it("propiedad y error corregido: un costo se lee igual en texto y en planilla, con cualquier separador de miles", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 9_999_999 }), fc.constantFrom(".", ","), (n, mark) => {
      const written = String(n).replace(/\B(?=(\d{3})+$)/g, mark);
      expect(readNumber(written)).toBe(n);
      expect(parseTable([["Modelo", "Costo"], ["iPhone 15 128", written]], options()).items[0]!.cost).toBe(n);
    }));
    expect(parseTable([["Modelo", "Costo"], ["iPhone 15 128", "450.123456"]], options()).items[0]!.cost).toBe(450.12);
  });
  it("error corregido: separadores mezclados o un cero adelante no son miles", () => {
    expect(["1.234,567", "1,234.567", "0.500"].map(readNumber)).toEqual([null, null, null]);
  });
  it("error corregido: el diccionario del proveedor se aplica literal, aunque tenga «$»", () => {
    for (const to of ["a$&b", "$$", "$1", "$`"]) expect(parseText("iphone 15 128 rarito usado 90% usd 500", options({}, { aliases: { rarito: to } })).items[0]!.notes ?? "").not.toContain("rarito");
  });

  const candidate = fc.record({
    id: fc.uuid(), supplierId: fc.constantFrom("a", "b"), modelId: fc.constantFrom(null, "iphone-15"), storageGb: fc.constantFrom(null, 128), condition: fc.constantFrom(null, "nuevo", "usado"),
    batteryPct: fc.option(fc.integer({ min: 1, max: 100 })), color: fc.constant(null), costUsd: fc.option(cents(1, 3000)), repairs: fc.constantFrom(null, "pantalla"), marginPct: fc.option(fc.double({ min: -500, max: 99, noNaN: true })), offerId: fc.constant(null),
  }).map((c) => c as Candidate);
  it("propiedad: el puntaje queda entre 0 y 100, y sin datos no hay puntaje", async () => {
    const n = fc.integer({ min: 0, max: 40 });
    await fc.assert(fc.property(candidate, fc.array(candidate, { maxLength: 8 }), n, n, fc.option(fc.integer({ min: 1, max: 5 })), fc.integer({ min: 0, max: 5 }), (c, list, asks, sold, trust, weight) => {
      const refs = list.filter((x) => x.modelId && x.storageGb && x.condition && x.costUsd).map((x) => ({ offerId: x.id, supplierId: x.supplierId, modelId: x.modelId!, storageGb: x.storageGb!, condition: x.condition!, batteryPct: x.batteryPct, costUsd: x.costUsd!, current: true }));
      const s = scoreCandidate(c, [c, ...list], refs, { inquiries: { "iphone-15": asks }, sold: { "iphone-15": sold }, days: {}, reliability: { a: trust } }, { precio: weight, bateria: weight });
      expect(s.coverage >= 0 && s.coverage <= 100).toBe(true);
      if (s.score === null) expect(s.coverage).toBe(0);
      else expect(Number.isInteger(s.score) && s.score >= 0 && s.score <= 100).toBe(true);
    }), { numRuns: 2000 });
  });
});

describe("clientes", () => {
  it("propiedad y error corregido: el celular da el mismo número escrito de cualquier forma, y sin código de área no se inventa", async () => {
    const area = fc.constantFrom("11", "221", "341", "351", "2215", "3329");
    await fc.assert(fc.property(area, fc.integer({ min: 0, max: 99_999_999 }), fc.constantFrom("", "0", "+54 ", "+54 9 ", "54"), fc.boolean(), (code, n, prefix, fifteen) => {
      // Un abonado que empieza con 15 es ambiguo de por sí: no hay forma de saber si es el prefijo.
      const local = String(n).padStart(8, "4").slice(0, 10 - code.length).replace(/^15/, "44");
      if (/^(\d{3}|\d{4})15/.test(code + local) && fifteen) return;
      expect(whatsappNumber(`${prefix}${code} ${fifteen ? "15 " : ""}${local}`)).toBe(`549${code}${local}`);
    }), { numRuns: 2000 });
    expect(whatsappNumber("15 1234 5678")).toBeNull();
  });
  it("propiedad y error corregido: lo que escribe el cliente no cambia el origen medido", async () => {
    await fc.assert(fc.property(fc.oneof(text, fc.constant("Ref: web-otra"), fc.constant("x\n\nRef: X · web-otra")), (typed) => {
      const message = `Qué le pasa: ${typed}\n${typed}\n\nRef: S-ABCDEF · web-servicio`;
      expect(contactOrigin(message)).toEqual({ origin: "servicio", sku: "S-ABCDEF" });
      const contact = buildContact({ whatsapp: "5491123456789", instagram: "x" }, message);
      expect(withSelection(contact, { title: "x", detail: "y", sku: "z" } as never)).toBe(contact);
    }));
  });
  it("propiedad y error corregido: el equipo elegido entra textual en el mensaje, y una sola vez", async () => {
    await fc.assert(fc.property(fc.oneof(text, fc.constantFrom("$&", "$1", "$`", "$$")), (detail) => {
      const selection = { title: "iPhone 15", detail, sku: "SKU-1" } as never;
      const once = withSelection(buildContact({ whatsapp: "5491123456789", instagram: "x" }, "Hola!\n\nRef: web-pie"), selection);
      expect(once.message).toBe(`Hola!\n\nMe interesa: iPhone 15, ${detail}.\n\nRef: SKU-1 · web-pie`);
      expect(new URL(once.href).searchParams.get("text")).toBe(once.message);
      expect(withSelection(once, selection)).toBe(once);
    }));
  });
  it("propiedad: ningún enlace rompe el catálogo, y filtrar nunca agrega ni repite equipos", async () => {
    const value = fc.oneof(text, fc.integer().map(String), fc.constantFrom("nuevo", "usado", "inmediata", "encargo", "si", ...NEEDS, ...SORTS));
    const keys = fc.constantFrom("modelo", "generacion", "condicion", "capacidad", "precioMax", "bateriaMin", "entrega", "uso", "toma", "aporte", "orden", "destacados", "utm");
    await fc.assert(fc.property(fc.dictionary(keys, fc.oneof(value, fc.array(value, { maxLength: 2 }))), (query) => {
      const f = parseFilters(query);
      const out = applyFilters(products, f);
      expect(new Set(out).size).toBe(out.length);
      expect(out.every((p) => products.includes(p) && (!f.precioMax || p.priceUsd <= f.precioMax) && (!f.condicion || p.condition === f.condicion))).toBe(true);
      expect(applyFilters(out, f)).toEqual(out);
    }), { numRuns: 1000 });
  });
  it("propiedad: el asesor respeta presupuesto, condición y capacidad, y no repite opciones", async () => {
    const request = fc.record({ budgetUsd: fc.integer({ min: 10, max: 3000 }).map(String), use: fc.constantFrom("trabajo", "uso-diario", "redes-y-fotos", "juegos-y-video"), camera: fc.constantFrom("poca", "mucha"), battery: fc.constantFrom("poca", "mucha"), condition: fc.constantFrom("indistinto", "nuevo", "usado"), minStorageGb: fc.constantFrom("0", "128", "256"), hasTradeIn: fc.constantFrom("si", "no") }).map((r) => r as AdvisorRequest);
    await fc.assert(fc.property(request, (r) => {
      const picks = recommend(products, r).map((x) => x.product);
      const top = Number(r.budgetUsd) * (r.hasTradeIn === "si" ? 1.25 : 1);
      expect(picks.length <= 3 && picks.every((p) => p.priceUsd <= top && p.storageGb >= Number(r.minStorageGb) && (r.condition === "indistinto" || p.condition === r.condition))).toBe(true);
      expect(new Set(picks.map((p) => `${p.modelId}-${p.storageGb}-${p.condition}`)).size).toBe(picks.length);
    }), { numRuns: 1000 });
  });
  it("propiedad: una entrega estimada cae en día hábil y nunca antes de la seña", async () => {
    await fc.assert(fc.property(fc.date({ min: new Date("2026-01-01"), max: new Date("2030-01-01"), noInvalidDate: true }), fc.uniqueArray(fc.integer({ min: 0, max: 6 })), fc.constantFrom("12:00", "13:30"), (at, weekdays, cutoff) => {
      const e = estimateDelivery(at, { cutoff, weekdays, closedDays: ["2027-01-01"] });
      if (!e) return;
      const day = addDays(at.toISOString().slice(0, 10), -1);
      expect(weekdays.includes(weekdayOf(e.day)) && e.day !== "2027-01-01" && e.day >= day).toBe(true);
    }), { numRuns: 1000 });
  });
  it("propiedad: sumar meses da siempre un día real", async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: -36, max: 36 }), (n, months) => { expect(isDay(addMonths(addDays("2024-01-01", n), months))).toBe(true); }));
  });
});
