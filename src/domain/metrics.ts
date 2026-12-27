import { addDays, addMonths } from "./dates";

export const PERIODS = ["mes", "7d", "30d", "90d", "anio"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = { mes: "Este mes", "7d": "7 días", "30d": "30 días", "90d": "90 días", anio: "Este año" };

export interface Range { from: string; to: string }

/** El anterior equivalente dura lo mismo: el mes en curso se compara contra los mismos días del mes pasado. */
export function periodRanges(period: Period, today: string): { current: Range; previous: Range } {
  if (period === "mes" || period === "anio") {
    const from = period === "mes" ? `${today.slice(0, 8)}01` : `${today.slice(0, 5)}01-01`;
    const back = period === "mes" ? -1 : -12;
    return { current: { from, to: today }, previous: { from: addMonths(from, back), to: addMonths(today, back) } };
  }
  const days = Number.parseInt(period, 10);
  const from = addDays(today, 1 - days);
  return { current: { from, to: today }, previous: { from: addDays(from, -days), to: addDays(from, -1) } };
}

/** Valores base que devuelve la función metrics() de la base. */
export interface RawMetrics {
  salesRevenue: number; tradeInValue: number; salesCost: number; salesFees: number; units: number; tradeIns: number;
  repairs: number; repairRevenue: number; repairCost: number; expenses: number;
  leads: number; leadsWon: number; capital: number; stockUnits: number; stockDays: number | null;
}

export type Unit = "usd" | "cantidad" | "porcentaje" | "dias";
export interface Kpi {
  id: string;
  label: string;
  unit: Unit;
  value: number | null;
  /** Relativa: variación en %. Puntos: diferencia entre dos porcentajes. null: no hay contra qué comparar. */
  delta: { kind: "relativa" | "puntos"; value: number | null };
  /** Hacia dónde es mejor. Sin valor: depende de la decisión del negocio. */
  better?: "sube" | "baja";
  hint: string;
  href: string;
}

const ratio = (a: number, b: number) => (b === 0 ? null : a / b);

function derive(m: RawMetrics) {
  const revenue = m.salesRevenue + m.repairRevenue;
  const gross = revenue - m.salesCost - m.repairCost;
  const net = gross - m.salesFees - m.expenses;
  return {
    revenue, gross, net,
    margin: ratio(net * 100, revenue),
    ticket: ratio(m.salesRevenue, m.units),
    conversion: ratio(m.leadsWon * 100, m.leads),
  };
}

export const relative = (x: number | null, y: number | null): Kpi["delta"] =>
  ({ kind: "relativa", value: x === null || y === null || y === 0 ? null : ((x - y) / Math.abs(y)) * 100 });

export function buildKpis(now: RawMetrics, before: RawMetrics, range: Range): Kpi[] {
  const a = derive(now);
  const b = derive(before);
  const points = (x: number | null, y: number | null): Kpi["delta"] =>
    ({ kind: "puntos", value: x === null || y === null ? null : x - y });
  const q = `?desde=${range.from}&hasta=${range.to}`;
  const cash = now.salesRevenue - now.tradeInValue + now.repairRevenue;
  return [
    { id: "facturacion", label: "Facturación", unit: "usd", value: a.revenue, delta: relative(a.revenue, b.revenue), better: "sube", hint: `En dinero: USD ${Math.round(cash).toLocaleString("es-AR")}. El resto, equipos en canje.`, href: `/admin/ventas${q}` },
    { id: "bruta", label: "Ganancia bruta", unit: "usd", value: a.gross, delta: relative(a.gross, b.gross), better: "sube", hint: "Facturación menos el costo final de cada unidad y reparación.", href: `/admin/ventas${q}` },
    { id: "neta", label: "Ganancia neta", unit: "usd", value: a.net, delta: relative(a.net, b.net), better: "sube", hint: "Bruta menos gastos del negocio y de cada venta. Antes de impuestos no cargados.", href: `/admin/gastos${q}` },
    { id: "margen", label: "Margen de rentabilidad", unit: "porcentaje", value: a.margin, delta: points(a.margin, b.margin), better: "sube", hint: "Ganancia neta sobre facturación.", href: `/admin/ventas${q}` },
    { id: "vendidos", label: "Equipos vendidos", unit: "cantidad", value: now.units, delta: relative(now.units, before.units), better: "sube", hint: "Ventas registradas con comprobante.", href: `/admin/ventas${q}` },
    { id: "ticket", label: "Ticket promedio", unit: "usd", value: a.ticket, delta: relative(a.ticket, b.ticket), better: "sube", hint: "Venta de equipos dividida por unidades.", href: `/admin/ventas${q}` },
    { id: "reparaciones", label: "Reparaciones", unit: "cantidad", value: now.repairs, delta: relative(now.repairs, before.repairs), better: "sube", hint: "Entregadas en el período.", href: `/admin/reparaciones${q}` },
    { id: "canjes", label: "Planes canje", unit: "cantidad", value: now.tradeIns, delta: relative(now.tradeIns, before.tradeIns), better: "sube", hint: "Ventas con un equipo recibido en parte de pago.", href: `/admin/ventas${q}&canje=si` },
    { id: "conversion", label: "Conversión comercial", unit: "porcentaje", value: a.conversion, delta: points(a.conversion, b.conversion), better: "sube", hint: `${now.leadsWon} de ${now.leads} clientes nuevos del período ya compraron.`, href: `/admin/clientes${q}` },
    { id: "capital", label: "Capital invertido", unit: "usd", value: now.capital, delta: relative(now.capital, before.capital), hint: `${now.stockUnits} unidades propias y de canje. Sin proveedores.`, href: "/admin/inventario?origen=capital" },
    { id: "antiguedad", label: "Antigüedad del stock", unit: "dias", value: now.stockDays, delta: relative(now.stockDays, before.stockDays), better: "baja", hint: "Días promedio desde que se compró cada unidad.", href: "/admin/inventario?origen=capital&orden=antiguedad" },
  ];
}

const integer = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0, signDisplay: "negative" });
const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: "negative" });

export function formatKpi(value: number | null, unit: Unit): string {
  if (value === null) return "Sin datos";
  if (unit === "usd") return `USD ${integer.format(value)}`;
  if (unit === "porcentaje") return `${decimal.format(value)}%`;
  if (unit === "dias") return `${integer.format(value)} días`;
  return integer.format(value);
}

export function formatDelta({ kind, value }: Kpi["delta"]): string {
  if (value === null) return "Sin período anterior para comparar";
  const text = decimal.format(Math.abs(value));
  const sign = text === "0,0" ? "" : value > 0 ? "+" : "−";
  return `${sign}${text}${kind === "puntos" ? " puntos" : "%"}`;
}
