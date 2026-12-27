"use server";

import { randomInt } from "node:crypto";
import { env } from "@/config/env";
import { recommend, type Recommendation } from "@/domain/advisor";
import { productTitle } from "@/domain/product";
import { estimateTradeIn, type QuoteStatus } from "@/domain/quote";
import { advisorSchema, bookingSchema, repairSchema, tradeInSchema } from "@/domain/requests";
import * as z from "@/domain/zod";
import { getBusiness } from "@/repositories/content";
import { dbErrorCode } from "@/repositories/db";
import { bookAppointment, cancelAppointment, loadQuoteInputs, saveRequest, type NewRequest } from "@/repositories/public-requests";
import { getPublicProducts } from "./catalog";
import { clientHash } from "./client-origin";
import { buildContact, type ContactTarget } from "./contact";
import { advisorMessage, repairMessage, tradeInMessage } from "./messages";

/**
 * Con base conectada la solicitud queda guardada (saved: true). Sin base, o si falla, solo existe
 * cuando el cliente manda el mensaje, y la interfaz se lo dice. Nunca se afirma que llegó sin que haya llegado.
 */
export type Prepared<T extends object = object> = ({ ok: true; contact: ContactTarget } & T) | { ok: false };

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const reference = (prefix: "C" | "S") =>
  `${prefix}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

const campaignOf = (input: unknown) => z.string().max(80).nullable().catch(null).parse(input);

async function save(request: Omit<NewRequest, "clientHash">): Promise<boolean> {
  if (!env.hasDatabase) return false;
  try {
    await saveRequest({ ...request, clientHash: await clientHash() });
    return true;
  } catch (error) {
    console.error(`[solicitudes] no se guardó (${dbErrorCode(error) ?? "sin código"})`);
    return false;
  }
}

export interface PreliminaryQuote { takeUsd: number; desired: { title: string; priceUsd: number; differenceUsd: number } | null }

export async function prepareTradeIn(input: unknown, campaign?: unknown): Promise<
  Prepared<{ reference: string; saved: boolean; quoteStatus: QuoteStatus; quote: PreliminaryQuote | null }>
> {
  const parsed = tradeInSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const data = parsed.data;
  const ref = reference("C");
  const desired = (await getPublicProducts()).find((p) => p.sku === data.desired);

  let takeUsd: number | null = null;
  if (env.hasDatabase && Number(data.storageGb)) {
    try {
      takeUsd = estimateTradeIn(data, await loadQuoteInputs(data.modelId, Number(data.storageGb)));
    } catch (error) {
      console.error("[canje] sin tablas disponibles, pasa a evaluación humana", dbErrorCode(error));
    }
  }
  const { name, phone, instagram, ...answers } = data;
  const saved = await save({
    kind: "canje", reference: ref, name, phone, instagram, answers, source: "web-canje",
    campaign: campaignOf(campaign), sku: desired?.sku ?? null, quoteUsd: takeUsd,
  });
  // Un importe que no quedó registrado no se le muestra al cliente: no habría con qué respaldarlo.
  const quote = saved && takeUsd !== null ? takeUsd : null;
  return {
    ok: true,
    reference: ref,
    saved,
    quoteStatus: quote === null ? "pendiente" : "preliminar",
    quote: quote === null ? null : {
      takeUsd: quote,
      desired: desired ? { title: productTitle(desired), priceUsd: desired.priceUsd, differenceUsd: desired.priceUsd - quote } : null,
    },
    contact: buildContact(await getBusiness(), tradeInMessage(data, ref, desired, quote)),
  };
}

export async function prepareRepair(input: unknown, campaign?: unknown): Promise<Prepared<{ reference: string; saved: boolean }>> {
  const parsed = repairSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const ref = reference("S");
  const { name, phone, instagram, ...answers } = parsed.data;
  const saved = await save({
    kind: "servicio", reference: ref, name, phone, instagram, answers, source: "web-servicio",
    campaign: campaignOf(campaign), sku: null, quoteUsd: null,
  });
  return { ok: true, reference: ref, saved, contact: buildContact(await getBusiness(), repairMessage(parsed.data, ref)) };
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

export type BookingResult = { ok: true; token: string } | { ok: false; reason: "ocupado" | "limite" | "error" };

export async function book(input: unknown, campaign?: unknown): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success || !env.hasDatabase) return { ok: false, reason: "error" };
  try {
    const { sku, ...data } = parsed.data;
    return { ok: true, token: await bookAppointment({ ...data, sku: sku || null, campaign: campaignOf(campaign), clientHash: await clientHash() }) };
  } catch (error) {
    const code = dbErrorCode(error);
    if (code === "23P01") return { ok: false, reason: "ocupado" };
    if (code === "PT429") return { ok: false, reason: "limite" };
    console.error(`[agenda] no se guardó el turno (${code ?? "sin código"})`);
    return { ok: false, reason: "error" };
  }
}

export async function cancelBooking(token: unknown): Promise<boolean> {
  const parsed = z.string().regex(/^[0-9a-f]{64}$/).safeParse(token);
  return parsed.success && env.hasDatabase ? cancelAppointment(parsed.data) : false;
}
