import "server-only";
import { cache } from "react";
import business from "../../content/business.json";
import faqs from "../../content/faqs.json";
import testimonials from "../../content/testimonials.json";
import { asPublic } from "./db";
import { env } from "@/config/env";
import { businessSchema, faqsSchema, testimonialsSchema, type Business } from "@/domain/content";

/**
 * Contenido editable. Los datos del negocio salen de la base si está conectada; las preguntas
 * y los testimonios siguen en archivos versionados.
 */
export const getBusiness = cache(async (): Promise<Business> => {
  const local = businessSchema.parse(business);
  if (!env.hasDatabase) return local;
  try {
    const [row] = await asPublic((tx) => tx`select name, instagram, whatsapp, area, locality, hours from public.business_settings`);
    // Dirección y mapa quedan en null a propósito: se comparten con el turno confirmado.
    return businessSchema.parse({ ...row, address: null, mapsUrl: null });
  } catch (error) {
    console.error("[contenido] base no disponible, se usa el archivo", error);
    return local;
  }
});
export const getFaqs = cache(async () => faqsSchema.parse(faqs));
export const getTestimonials = cache(async () => testimonialsSchema.parse(testimonials));
