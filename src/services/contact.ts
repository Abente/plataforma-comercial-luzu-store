import type { Business } from "@/domain/content";
import type { Selection } from "@/domain/product";

export interface ContactTarget {
  channel: "whatsapp" | "instagram";
  href: string;
  /** Texto a enviar. Instagram no admite texto precargado: la interfaz lo copia. */
  message: string;
}

const whatsappLink = (base: string, message: string) => `${base}?text=${encodeURIComponent(message)}`;

/** WhatsApp si hay número confirmado; si no, el Instagram oficial. Nunca un enlace roto. */
export function buildContact(business: Pick<Business, "whatsapp" | "instagram">, message: string): ContactTarget {
  return business.whatsapp
    ? { channel: "whatsapp", href: whatsappLink(`https://wa.me/${business.whatsapp}`, message), message }
    : { channel: "instagram", href: `https://ig.me/m/${business.instagram}`, message };
}

/** Suma el equipo elegido a un mensaje general. Si el mensaje ya habla de un equipo, una solicitud, una visita o una búsqueda, no lo toca. */
export function withSelection(contact: ContactTarget, selection: Selection | null): ContactTarget {
  if (!selection || !/(?:^|\n)Ref: web-(?!agenda|busqueda)[a-z-]+$/.test(contact.message)) return contact;
  const message = contact.message.replace(/\n\nRef: (?=web-[a-z-]+$)/, () => `\n\nMe interesa: ${selection.title}, ${selection.detail}.\n\nRef: ${selection.sku} · `);
  return { ...contact, message, href: contact.channel === "whatsapp" ? whatsappLink(contact.href.split("?")[0]!, message) : contact.href };
}

/** Todos los mensajes terminan con "Ref: [código ·] web-origen": de ahí sale el dato para medir. Solo vale la última línea: el resto lo escribe el cliente. */
export function contactOrigin(message: string): { origin?: string; sku?: string } {
  const match = /(?:^|\n)Ref: (?:(\S+) · )?web-([a-z-]+)$/.exec(message);
  return { origin: match?.[2], sku: match?.[1] };
}
