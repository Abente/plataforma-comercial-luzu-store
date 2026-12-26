import "server-only";
import { z } from "zod";

/** Una variable presente pero vacía equivale a no configurada. */
const blank = (v: unknown) => (v === "" ? undefined : v);

const schema = z.object({
  // Sin configurar se asume producción: el modo seguro es el predeterminado.
  APP_ENV: z.preprocess(blank, z.enum(["development", "preview", "production"]).default("production")),
  SITE_URL: z.preprocess(blank, z.url().optional()),
  INVENTORY_SOURCE: z.preprocess(blank, z.enum(["file", "demo"]).default("file")),
  INVENTORY_MAX_AGE_HOURS: z.preprocess(blank, z.coerce.number().positive().default(72)),
});

const parsed = schema.parse(process.env);
const isProduction = parsed.APP_ENV === "production" || process.env.VERCEL_ENV === "production";

if (isProduction && parsed.INVENTORY_SOURCE === "demo") {
  throw new Error("INVENTORY_SOURCE=demo está prohibido en producción: publicaría equipos y precios ficticios.");
}

export const env = {
  isProduction,
  isDemo: parsed.INVENTORY_SOURCE === "demo",
  siteUrl: (parsed.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Solo se indexa producción con dominio configurado. */
  isIndexable: isProduction && parsed.SITE_URL !== undefined,
  inventorySource: parsed.INVENTORY_SOURCE,
  inventoryMaxAgeHours: parsed.INVENTORY_MAX_AGE_HOURS,
};
