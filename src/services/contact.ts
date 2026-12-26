import type { Business } from "@/domain/content";

export interface ContactTarget {
  channel: "whatsapp" | "instagram";
  href: string;
  /** Texto a enviar. Instagram no admite texto precargado: la interfaz lo copia. */
  message: string;
}

/** WhatsApp si hay número confirmado; si no, el Instagram oficial. Nunca un enlace roto. */
export function buildContact(business: Pick<Business, "whatsapp" | "instagram">, message: string): ContactTarget {
  return business.whatsapp
    ? {
        channel: "whatsapp",
        href: `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`,
        message,
      }
    : { channel: "instagram", href: `https://ig.me/m/${business.instagram}`, message };
}
