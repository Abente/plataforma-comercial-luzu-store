import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/config/env";

/** Identifica al origen para limitar envíos sin guardar su IP. Cambia cada día: no sirve para seguir a nadie. */
export async function clientHash(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocido";
  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", env.appSecret).update(`${day}|${ip}`).digest("hex");
}
