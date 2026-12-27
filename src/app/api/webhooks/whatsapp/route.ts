import * as z from "@/domain/zod";
import { env } from "@/config/env";
import { conversationStarted } from "@/repositories/integrations";
import { sameSecret, sign } from "@/services/signature";

const payload = z.object({
  entry: z.array(z.object({ changes: z.array(z.object({ value: z.object({ messages: z.array(z.object({ from: z.string().max(20) })).optional() }) })) })),
});

/** Meta comprueba la dirección con este pedido al configurarla. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const ok = env.whatsappWebhook && query.get("hub.mode") === "subscribe" && sameSecret(query.get("hub.verify_token") ?? "", env.whatsappWebhook.verifyToken);
  return ok ? new Response(query.get("hub.challenge"), { headers: { "Content-Type": "text/plain" } }) : new Response(null, { status: 404 });
}

/** Un mensaje entrante es lo único que cuenta como conversación iniciada. El texto no se guarda ni se registra. */
export async function POST(request: Request) {
  if (!env.hasDatabase || !env.whatsappWebhook) return new Response(null, { status: 404 });
  const body = await request.text();
  if (!sameSecret(request.headers.get("x-hub-signature-256") ?? "", sign(env.whatsappWebhook.appSecret, body))) return new Response(null, { status: 401 });
  let phones: string[] = [];
  try {
    phones = payload.parse(JSON.parse(body)).entry.flatMap((e) => e.changes.flatMap((c) => c.value.messages?.map((m) => m.from) ?? []));
  } catch {
    return new Response(null, { status: 200 }); // Otro tipo de aviso de Meta: no nos interesa.
  }
  for (const phone of new Set(phones)) await conversationStarted(phone);
  return new Response(null, { status: 200 });
}
