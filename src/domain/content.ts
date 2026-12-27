import * as z from "./zod";

/** null significa "sin confirmar": la interfaz oculta el dato, nunca lo rellena. */
export const businessSchema = z.strictObject({
  name: z.string().min(1),
  instagram: z.string().regex(/^[a-z0-9._]{1,30}$/i),
  /** Celular argentino en formato internacional sin signos: 549 + área + número. */
  whatsapp: z.string().regex(/^549\d{10}$/, "Formato: 549 + código de área + número, sin 0 ni 15").nullable(),
  address: z.string().min(1).nullable(),
  /** Zona general de atención: se puede publicar sin dirección exacta. */
  area: z.string().min(1).nullable(),
  /** Localidad confirmada (p. ej. San Justo). Reemplaza a la zona en títulos y datos estructurados. */
  locality: z.string().min(1).nullable(),
  mapsUrl: z.url().nullable(),
  hours: z.array(z.strictObject({ days: z.string(), time: z.string() })).nullable(),
});
export type Business = z.infer<typeof businessSchema>;

/** La dirección completa; si falta, la zona. */
export const placeOf = (b: Pick<Business, "address" | "locality" | "area">): string | null =>
  b.address ? [b.address, b.locality].filter(Boolean).join(", ") : b.area;

export const faqsSchema = z.array(
  z.strictObject({ id: z.string(), topic: z.string(), question: z.string(), answer: z.string() }),
);
export type Faq = z.infer<typeof faqsSchema>[number];

export const testimonialsSchema = z.array(
  z.strictObject({
    id: z.string(),
    author: z.string(),
    quote: z.string(),
    /** Enlace a la reseña o publicación original que la respalda. */
    sourceUrl: z.url(),
    /** El cliente autorizó publicarla. Sin esto el registro es inválido. */
    consent: z.literal(true),
  }),
);
export type Testimonial = z.infer<typeof testimonialsSchema>[number];
