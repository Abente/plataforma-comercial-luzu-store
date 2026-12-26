"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Copia un enlace privado del cliente. La ruta se completa con el dominio donde está abierto el panel. */
export function CopyLink({ path, label }: { path: string; label: string }) {
  const [state, setState] = useState("");
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button variant="secondary" className="min-h-11! px-4! py-2!" onClick={async () => {
        const url = window.location.origin + path;
        try {
          await navigator.clipboard.writeText(url);
          setState("Copiado");
        } catch {
          setState(url);
        }
      }}>{label}</Button>
      <span role="status" className="break-all text-sm">{state}</span>
    </span>
  );
}
