"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { track } from "./visit";

/** Menú nativo de compartir en el celular; en computadoras copia el enlace. */
export function ShareButton({ title, text, sku }: { title: string; text: string; sku: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    track("share", { origin: "ficha", sku });
    try {
      if (navigator.share) return await navigator.share({ title, text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Canceló el menú o el navegador no lo permite: no hay nada que avisar.
    }
  };
  return (
    <>
    <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 font-medium text-luzu">
      <Share2 aria-hidden className="size-5" />
      {copied ? "Enlace copiado" : "Compartir"}
    </button>
    {/* Fuera del botón: adentro, el botón queda sin nombre para los lectores de pantalla. */}
    <span role="status" className="sr-only">{copied && "Enlace copiado"}</span>
    </>
  );
}
