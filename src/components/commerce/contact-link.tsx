"use client";

import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { InstagramIcon, WhatsappIcon } from "@/components/ui/brand-icons";
import type { Selection } from "@/domain/product";
import { contactOrigin, withSelection, type ContactTarget } from "@/services/contact";
import { selectedProduct, track } from "./visit";

const NOTICE_MS = 5000;

interface Props {
  contact: ContactTarget;
  className?: string;
  children: ReactNode;
  /** Nombre accesible cuando el contenido visible es solo un ícono. */
  label?: string;
  /** Equipo por el que consulta: queda elegido para el resto de la visita. */
  select?: Selection;
}

/** Todo contacto saliente pasa por acá: suma el equipo elegido y registra el clic. */
export function ContactLink({ contact: base, className, children, label, select }: Props) {
  const contact = withSelection(base, selectedProduct.use());
  const [copied, setCopied] = useState(false);

  // Instagram se abre en otra pestaña: el aviso recién empieza a correr cuando el cliente lo puede leer.
  useEffect(() => {
    if (!copied) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(() => setCopied(false), NOTICE_MS);
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", run); };
  }, [copied]);
  const isWhatsapp = contact.channel === "whatsapp";
  const Icon = isWhatsapp ? WhatsappIcon : InstagramIcon;

  // Instagram no permite precargar texto: se copia para que el cliente lo pegue.
  const copy = () => {
    navigator.clipboard?.writeText(contact.message).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };

  return (
    <>
      <a
        href={contact.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        aria-label={label}
        onClick={() => {
          if (!isWhatsapp) copy();
          if (select) selectedProduct.set(select);
          track(`${contact.channel}_click`, contactOrigin(contact.message));
        }}
        data-channel={contact.channel}
      >
        <Icon className="size-5 shrink-0" />
        {children}
      </a>
      {/* Por encima de la barra de la ficha, para no tapar el botón que se acaba de tocar. */}
      <span className={copied ? "on-dark fixed inset-x-4 bottom-32 z-50 mx-auto flex max-w-sm items-center gap-2 rounded-control bg-ink py-2 pl-5 pr-2 text-left text-base font-normal text-white shadow-xl lg:bottom-6" : "sr-only"}>
        <span role="status" className="flex-1">{copied && "Copiamos tu mensaje. Pegalo en el chat de Instagram."}</span>
        {copied && (
          <button type="button" aria-label="Cerrar aviso" onClick={() => setCopied(false)} className="grid size-11 shrink-0 place-items-center"><X aria-hidden className="size-5" /></button>
        )}
      </span>
    </>
  );
}
