import * as z from "@/domain/zod";
import { env } from "@/config/env";
import { trackEvent } from "@/repositories/public-requests";
import { clientHash } from "@/services/client-origin";

const event = z.object({
  type: z.enum(["whatsapp_click", "instagram_click", "share", "advisor_completed", "view_item"]),
  origin: z.string().max(40).optional(),
  sku: z.string().max(40).optional(),
  campaign: z.string().max(80).optional(),
});

/** Medir nunca puede molestar al cliente: la respuesta es siempre la misma. */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!env.hasDatabase || Number(request.headers.get("content-length") ?? 0) > 1000) return done;
  try {
    await trackEvent({ ...event.parse(await request.json()), clientHash: await clientHash() });
  } catch {
    // Evento inválido o límite alcanzado: se descarta.
  }
  return done;
}
