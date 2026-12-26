import { ButtonLink, buttonClass } from "@/components/ui/button";
import type { Business } from "@/domain/content";
import { buildContact } from "@/services/contact";
import { ContactLink } from "./contact-link";

export function EmptyStock({ business }: { business: Business }) {
  const contact = buildContact(business, "Hola Luzu! Estoy buscando un iPhone. ¿Qué equipos tienen disponibles?\n\nRef: web-sin-stock");
  return (
    <div className="rounded-panel bg-mist px-6 py-14 text-center sm:px-12">
      <p className="text-heading font-medium">En este momento no hay equipos publicados</p>
      <p className="mx-auto mt-3 max-w-lg text-soft">
        Solo mostramos equipos con disponibilidad confirmada. Contanos qué buscás y te decimos qué tenemos.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <ContactLink contact={contact} className={buttonClass("primary")}>Preguntar por stock</ContactLink>
        <ButtonLink href="/plan-canje" variant="secondary">Cotizar mi iPhone</ButtonLink>
      </div>
    </div>
  );
}
