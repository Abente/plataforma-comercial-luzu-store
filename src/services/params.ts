import { isDay, today } from "@/domain/dates";
import { periodRanges, type Range } from "@/domain/metrics";

type Param = string | string[] | undefined;
export const one = (v: Param): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, 80) : undefined);

/** Rango de la dirección, o el mes en curso si falta o no es válido. */
export const rangeOf = (from: Param, to: Param): Range =>
  isDay(from) && isDay(to) && from <= to ? { from, to } : periodRanges("mes", today()).current;
export const isUuid = (v: Param): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
