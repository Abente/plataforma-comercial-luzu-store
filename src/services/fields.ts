import { isDay } from "@/domain/dates";
import { getModel } from "@/domain/iphone-models";
import type { KeyOf } from "@/domain/operations";
import * as z from "@/domain/zod";

/** Campos de los formularios del panel: vacío es null, y cada error dice qué revisar. */
export const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
export const text = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max, `Máximo ${max} caracteres.`).nullish()).transform((v) => v ?? null);
export const required = (what: string, max: number) => z.string(`Falta ${what}.`).trim().min(1, `Falta ${what}.`).max(max, `${what}: máximo ${max} caracteres.`);
export const money = (what: string) => z.coerce.number(`Revisá ${what}.`).min(0, `Revisá ${what}.`).max(999_999, `Revisá ${what}.`).transform((n) => Math.round(n * 100) / 100);
export const optionalMoney = (what: string) => z.preprocess(blankToNull, money(what).nullish()).transform((v) => v ?? null);
export const optionalInt = (min: number, max: number, message: string) => z.preprocess(blankToNull, z.coerce.number(message).int(message).min(min, message).max(max, message).nullish()).transform((v) => v ?? null);
export const day = (what: string) => z.string().refine(isDay, `Revisá ${what}.`);
export const optionalDay = (what: string) => z.preprocess(blankToNull, day(what).nullish()).transform((v) => v ?? null);
export const uuid = z.uuid("Registro inválido.");
export const optionalUuid = z.preprocess(blankToNull, uuid.nullish()).transform((v) => v ?? null);
export const checkbox = z.preprocess((v) => v === "on", z.boolean());
export const oneOf = <T extends Record<string, string>>(map: T, message = "Elegí una opción válida.") =>
  z.string(message).refine((v): v is KeyOf<T> => Object.hasOwn(map, v), message);
export const model = z.string("Elegí el modelo.").refine((id) => getModel(id) !== undefined, "Elegí un modelo de la lista.");
export const phone = z.preprocess(blankToNull, z.string().max(25).refine((v) => /^\D*(\d\D*){10,13}$/.test(v), "El celular va con código de área.").nullish()).transform((v) => v ?? null);
