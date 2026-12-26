"use server";

import { randomInt } from "node:crypto";
import { recommend, type Recommendation } from "@/domain/advisor";
import type { QuoteStatus } from "@/domain/quote";
import { advisorSchema, repairSchema, tradeInSchema } from "@/domain/requests";
import { getBusiness } from "@/repositories/content";
import { getPublicProducts } from "./catalog";
import { buildContact, type ContactTarget } from "./contact";
import { advisorMessage, repairMessage, tradeInMessage } from "./messages";

/**
 * Fase 1: estas acciones validan y arman el mensaje, pero NO guardan ni envían nada.
 * La solicitud existe recién cuando el cliente la manda por el chat, y la interfaz lo dice.
 * Fase 2: persistir acá, antes de devolver, con rate limiting y control de spam.
 */
export type Prepared<T extends object = object> = ({ ok: true; contact: ContactTarget } & T) | { ok: false };

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const reference = (prefix: "C" | "S") =>
  `${prefix}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export async function prepareTradeIn(
  input: unknown,
): Promise<Prepared<{ reference: string; quoteStatus: QuoteStatus }>> {
  const parsed = tradeInSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const ref = reference("C");
  // Sin tablas ni reglas autorizadas, toda cotización va a evaluación humana.
  return {
    ok: true,
    reference: ref,
    quoteStatus: "pendiente",
    contact: buildContact(await getBusiness(), tradeInMessage(parsed.data, ref)),
  };
}

export async function prepareRepair(input: unknown): Promise<Prepared<{ reference: string }>> {
  const parsed = repairSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const ref = reference("S");
  return { ok: true, reference: ref, contact: buildContact(await getBusiness(), repairMessage(parsed.data, ref)) };
}

export async function runAdvisor(input: unknown): Promise<Prepared<{ picks: Recommendation[] }>> {
  const parsed = advisorSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const picks = recommend(await getPublicProducts(), parsed.data);
  return {
    ok: true,
    picks,
    contact: buildContact(await getBusiness(), advisorMessage(parsed.data, picks.map((p) => p.product))),
  };
}
