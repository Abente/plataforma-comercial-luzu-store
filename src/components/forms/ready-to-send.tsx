"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ContactLink } from "@/components/commerce/contact-link";
import { Button, buttonClass } from "@/components/ui/button";
import type { ContactTarget } from "@/services/contact";

interface Props {
  title: string;
  /** Ya quedó guardada: el mensaje pasa a ser opcional. */
  saved?: boolean;
  reference?: string;
  contact: ContactTarget;
  children?: ReactNode;
  onRestart: () => void;
}

/** Solo dice "recibimos" si la solicitud quedó guardada. Si no, avisa que falta mandarla. */
export function ReadyToSend({ title, saved, reference, contact, children, onRestart }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const app = contact.channel === "whatsapp" ? "WhatsApp" : "Instagram";
  return (
    <div>
      <h2 ref={heading} tabIndex={-1} className="text-title outline-none">{title}</h2>
      <p className="mt-4 text-lg">
        {saved
          ? `Tu número es ${reference}. Si querés adelantarlo o sumar fotos, mandanos también este mensaje por ${app}.`
          : `Falta un paso: envianos este mensaje por ${app}. Hasta que no lo mandes, no nos llega.`}
        {contact.channel === "instagram" && " Al tocar el botón lo copiamos para que lo pegues en el chat."}
      </p>
      <pre tabIndex={0} aria-label="Mensaje para enviar" className="mt-6 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-control border border-line bg-white p-5 font-sans text-base">
        {contact.message}
      </pre>
      <div className="mt-6 flex flex-wrap gap-3">
        <ContactLink contact={contact} className={buttonClass("primary")}>
          {contact.channel === "whatsapp" ? "Enviar por WhatsApp" : "Copiar y abrir Instagram"}
        </ContactLink>
        <Button variant="ghost" onClick={onRestart}>Empezar de nuevo</Button>
      </div>
      {children && <div className="mt-8 grid gap-3 text-soft">{children}</div>}
    </div>
  );
}
