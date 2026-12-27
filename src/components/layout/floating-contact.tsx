"use client";

import { usePathname } from "next/navigation";
import { ContactLink } from "@/components/commerce/contact-link";
import { compareList } from "@/components/commerce/visit";
import type { ContactTarget } from "@/services/contact";

/** En móvil se oculta donde ya hay contacto a la vista o taparía otra acción: la barra de la ficha, la de comparar y los formularios. */
const HIDDEN_ON_MOBILE = /^\/(equipos\/.+|plan-canje|servicio-tecnico|asesor|agendar|comparar|contacto|nosotros|preguntas-frecuentes|turno|reparacion)/;

export function FloatingContact({ contact }: { contact: ContactTarget }) {
  const path = usePathname();
  const comparing = (compareList.use() ?? []).length > 0 && path === "/equipos";
  const hidden = comparing || HIDDEN_ON_MOBILE.test(path);
  return (
    <div className={`fixed bottom-5 right-5 z-30 ${hidden ? "hidden lg:block" : ""}`}>
      <ContactLink
        contact={contact}
        label={contact.channel === "whatsapp" ? "Escribinos por WhatsApp" : "Escribinos por Instagram"}
        className="on-dark grid size-14 place-items-center rounded-full bg-leaf text-white shadow-lg ring-2 ring-white transition-colors hover:bg-luzu [&>svg]:size-7"
      >
        {null}
      </ContactLink>
    </div>
  );
}
