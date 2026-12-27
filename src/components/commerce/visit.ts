"use client";

import { createSessionStore } from "@/components/session-store";
import type { Selection } from "@/domain/product";

/** Equipo que le interesa al cliente: lo siguen el canje, la agenda, el asesor y los mensajes. */
export const selectedProduct = createSessionStore<Selection>("luzu:equipo");
/** Equipos marcados para comparar, por slug. */
export const compareList = createSessionStore<{ slug: string; title: string }[]>("luzu:comparar");
/** Lo que el cliente ya escribió en un formulario, para no volver a pedirlo. */
export const customer = createSessionStore<{ name: string; phone: string; instagram: string }>("luzu:cliente");
/** De dónde llegó, si el enlace lo dice (utm_source / utm_campaign). */
export const campaign = createSessionStore<string>("luzu:campana");

export const rememberCustomer = (next: { name: string; phone?: string; instagram?: string }) =>
  customer.set({ name: next.name, phone: next.phone ?? customer.get()?.phone ?? "", instagram: next.instagram ?? customer.get()?.instagram ?? "" });

/** Medición propia y anónima. Un clic es intención: no equivale a conversación ni a venta. */
export function track(type: string, detail: { origin?: string; sku?: string } = {}) {
  if (!document.querySelector("[data-medicion]")) return;
  const body = JSON.stringify({ type, ...detail, campaign: campaign.get() ?? undefined });
  navigator.sendBeacon("/api/eventos", new Blob([body], { type: "application/json" }));
}
