import "server-only";
import type { QuoteInputs } from "@/domain/quote";
import type { AppointmentReason, KeyOf, REPAIR_STATUS_LABEL, APPOINTMENT_STATUS_LABEL, SERVICE_LABEL, VARIANT_LABEL } from "@/domain/operations";
import { asPublic } from "./db";

/** Lo que la web pública puede hacer contra la base: solo funciones con permisos mínimos. */

export interface NewRequest {
  kind: "canje" | "servicio";
  reference: string;
  name: string;
  phone: string;
  instagram: string;
  answers: Record<string, unknown>;
  source: string;
  campaign: string | null;
  sku: string | null;
  quoteUsd: number | null;
  clientHash: string;
}

export const saveRequest = (r: NewRequest) =>
  asPublic(async (tx) => {
    await tx`select public.submit_request(${r.kind}, ${r.reference}, ${r.name}, ${r.phone || null}, ${r.instagram || null},
      ${tx.json(r.answers as never)}, ${r.source}, ${r.campaign}, ${r.sku}, ${r.quoteUsd}, ${r.clientHash})`;
  });

export const loadQuoteInputs = (modelId: string, storageGb: number) =>
  asPublic(async (tx) => (await tx`select public.quote_inputs(${modelId}, ${storageGb}) as data`)[0]!.data as QuoteInputs | null);

export const freeSlots = () =>
  asPublic(async (tx) => (await tx`select starts from public.free_slots()`).map((r) => (r.starts as Date).toISOString()));

export const bookAppointment = (b: { name: string; phone: string; reason: AppointmentReason; starts: string; sku: string | null; campaign: string | null; clientHash: string }) =>
  asPublic(async (tx) =>
    (await tx`select public.book_appointment(${b.name}, ${b.phone}, ${b.reason}, ${b.starts}, ${b.sku}, 'web-agenda', ${b.campaign}, ${b.clientHash}) as token`)[0]!.token as string);

export interface AppointmentView {
  reference: string;
  reason: AppointmentReason;
  status: KeyOf<typeof APPOINTMENT_STATUS_LABEL>;
  starts: string;
  ends: string;
  model_id: string | null;
  storage_gb: number | null;
  sku: string | null;
  address: string | null;
  locality: string | null;
  maps_url: string | null;
}
export const findAppointment = (token: string) =>
  asPublic(async (tx) => (await tx`select public.appointment_by_token(${token}) as data`)[0]!.data as AppointmentView | null);
export const cancelAppointment = (token: string) =>
  asPublic(async (tx) => (await tx`select public.cancel_appointment(${token}) as done`)[0]!.done as boolean);

export interface RepairView {
  reference: string;
  model_id: string;
  other_model: string | null;
  service: KeyOf<typeof SERVICE_LABEL>;
  variant: KeyOf<typeof VARIANT_LABEL> | null;
  status: KeyOf<typeof REPAIR_STATUS_LABEL>;
  price_usd: number | null;
  approved: boolean;
  note: string | null;
  history: { status: KeyOf<typeof REPAIR_STATUS_LABEL>; at: string }[];
}
export const findRepair = (token: string) =>
  asPublic(async (tx) => (await tx`select public.repair_by_token(${token}) as data`)[0]!.data as RepairView | null);

export const trackEvent = (e: { type: string; origin?: string; sku?: string; campaign?: string; clientHash: string }) =>
  asPublic(async (tx) => {
    await tx`select public.track(${e.type}, ${e.origin ?? null}, ${e.sku ?? null}, ${e.campaign ?? null}, ${e.clientHash})`;
  });
