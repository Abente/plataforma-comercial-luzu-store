import "server-only";
import { cache } from "react";
import business from "../../content/business.json";
import faqs from "../../content/faqs.json";
import testimonials from "../../content/testimonials.json";
import { businessSchema, faqsSchema, testimonialsSchema } from "@/domain/content";

/**
 * Contenido editable. Fase 1: archivos JSON versionados. Fase 2: Supabase detrás de
 * estas mismas funciones; por eso ya son asíncronas.
 */
export const getBusiness = cache(async () => businessSchema.parse(business));
export const getFaqs = cache(async () => faqsSchema.parse(faqs));
export const getTestimonials = cache(async () => testimonialsSchema.parse(testimonials));
