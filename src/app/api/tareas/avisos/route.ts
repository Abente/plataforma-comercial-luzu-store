import { env } from "@/config/env";
import { markDelivered, takeEvents } from "@/repositories/integrations";
import { sameSecret, sign } from "@/services/signature";

/**
 * Entrega a n8n lo que pasó en el sistema (solicitudes, turnos, reparaciones). La llama un cron.
 * No envía mensajes a clientes: eso lo decide el flujo de n8n, que se activa con autorización.
 */
export async function GET(request: Request) {
  if (!env.hasDatabase || !env.cronSecret || !env.n8n) return new Response(null, { status: 404 });
  if (!sameSecret(request.headers.get("authorization") ?? "", `Bearer ${env.cronSecret}`)) return new Response(null, { status: 401 });
  let delivered = 0;
  const events = await takeEvents(20);
  for (const event of events) {
    const body = JSON.stringify(event);
    try {
      const response = await fetch(env.n8n.url, {
        method: "POST", body, redirect: "error", signal: AbortSignal.timeout(5000),
        headers: { "Content-Type": "application/json", "X-Luzu-Signature": sign(env.n8n.secret, body), "X-Luzu-Event": String(event.id) },
      });
      if (!response.ok) continue;
      await markDelivered(event.id);
      delivered++;
    } catch {
      // Queda en la cola: se reintenta con espera creciente.
    }
  }
  return Response.json({ taken: events.length, delivered });
}
