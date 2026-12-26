"use client";

import { useState, type ReactNode } from "react";
import { InstagramIcon, WhatsappIcon } from "@/components/ui/brand-icons";
import type { ContactTarget } from "@/services/contact";

interface Props {
  contact: ContactTarget;
  className?: string;
  children: ReactNode;
  /** Nombre accesible cuando el contenido visible es solo un ícono. */
  label?: string;
}

/** Todo contacto saliente pasa por acá: es el punto donde se conectará la medición (Fase 3). */
export function ContactLink({ contact, className, children, label }: Props) {
  const [copied, setCopied] = useState(false);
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
        onClick={isWhatsapp ? undefined : copy}
        data-channel={contact.channel}
      >
        <Icon className="size-5 shrink-0" />
        {children}
      </a>
      <span
        role="status"
        className={
          copied
            ? "fixed inset-x-4 bottom-6 z-50 mx-auto max-w-sm rounded-control bg-ink px-5 py-4 text-center text-base text-white shadow-xl"
            : "sr-only"
        }
      >
        {copied && "Copiamos tu mensaje. Pegalo en el chat de Instagram."}
      </span>
    </>
  );
}
