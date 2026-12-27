/** Fechas del negocio: siempre en hora argentina (UTC−3, sin horario de verano). Un día es "AAAA-MM-DD". */
const TZ = "America/Argentina/Buenos_Aires";

export const dayOf = (date: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
export const today = (): string => dayOf(new Date());

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** Mismo día de otro mes; si no existe (31 de febrero), el último de ese mes. */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

const dayFormat = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const longDayFormat = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });

export const formatDay = (day: string): string => dayFormat.format(utc(day));
export const formatLongDay = (day: string): string => longDayFormat.format(utc(day));
export const formatTime = (date: Date | string): string => timeFormat.format(new Date(date));
export const formatDateTime = (date: Date | string): string => `${formatDay(dayOf(new Date(date)))}, ${formatTime(date)}`;

/** 0 es domingo. */
export const weekdayOf = (day: string): number => utc(day).getUTCDay();

export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v).getTime()) && iso(utc(v)) === v;
