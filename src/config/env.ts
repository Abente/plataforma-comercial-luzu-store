import "server-only";
import * as z from "zod";

/** Una variable presente pero vacía equivale a no configurada. */
const blank = (v: unknown) => (v === "" ? undefined : v);

const schema = z.object({
  // Sin configurar se asume producción: el modo seguro es el predeterminado.
  APP_ENV: z.preprocess(blank, z.enum(["development", "preview", "production"]).default("production")),
  SITE_URL: z.preprocess(blank, z.url().optional()),
  INVENTORY_SOURCE: z.preprocess(blank, z.enum(["file", "demo", "database"]).default("file")),
  /** Postgres con las migraciones aplicadas. Sin esto no hay panel, agenda ni se guardan solicitudes. */
  DATABASE_URL: z.preprocess(blank, z.string().regex(/^postgres(ql)?:\/\//).optional()),
  /** Firma identificadores de origen. Obligatorio con base de datos. */
  APP_SECRET: z.preprocess(blank, z.string().min(32).optional()),
  /** Protege la tarea que entrega eventos a n8n. */
  CRON_SECRET: z.preprocess(blank, z.string().min(24).optional()),
  N8N_WEBHOOK_URL: z.preprocess(blank, z.url({ protocol: /^https?$/ }).optional()),
  N8N_WEBHOOK_SECRET: z.preprocess(blank, z.string().min(24).optional()),
  WHATSAPP_APP_SECRET: z.preprocess(blank, z.string().optional()),
  WHATSAPP_VERIFY_TOKEN: z.preprocess(blank, z.string().min(16).optional()),
  INVENTORY_MAX_AGE_HOURS: z.preprocess(blank, z.coerce.number().positive().default(72)),
});

const parsed = schema.parse(process.env);
const isProduction = parsed.APP_ENV === "production" || process.env.VERCEL_ENV === "production";

if (isProduction && parsed.INVENTORY_SOURCE === "demo") {
  throw new Error("INVENTORY_SOURCE=demo está prohibido en producción: publicaría equipos y precios ficticios.");
}

if (parsed.DATABASE_URL && !parsed.APP_SECRET) throw new Error("Con DATABASE_URL hace falta APP_SECRET (32 caracteres o más).");
if (parsed.INVENTORY_SOURCE === "database" && !parsed.DATABASE_URL) throw new Error("INVENTORY_SOURCE=database necesita DATABASE_URL.");
if (parsed.N8N_WEBHOOK_URL && !parsed.N8N_WEBHOOK_SECRET) throw new Error("N8N_WEBHOOK_URL necesita N8N_WEBHOOK_SECRET: los eventos van firmados.");

export const env = {
  isProduction,
  isDemo: parsed.INVENTORY_SOURCE === "demo",
  siteUrl: (parsed.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Solo se indexa producción con dominio configurado. */
  isIndexable: isProduction && parsed.SITE_URL !== undefined,
  hasDatabase: parsed.DATABASE_URL !== undefined,
  databaseUrl: parsed.DATABASE_URL,
  appSecret: parsed.APP_SECRET ?? "",
  cronSecret: parsed.CRON_SECRET,
  n8n: parsed.N8N_WEBHOOK_URL ? { url: parsed.N8N_WEBHOOK_URL, secret: parsed.N8N_WEBHOOK_SECRET! } : undefined,
  whatsappWebhook:
    parsed.WHATSAPP_APP_SECRET && parsed.WHATSAPP_VERIFY_TOKEN
      ? { appSecret: parsed.WHATSAPP_APP_SECRET, verifyToken: parsed.WHATSAPP_VERIFY_TOKEN }
      : undefined,
  inventorySource: parsed.INVENTORY_SOURCE,
  inventoryMaxAgeHours: parsed.INVENTORY_MAX_AGE_HOURS,
};
