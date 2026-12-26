"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import type { ActionState } from "@/services/staff-action";

interface Props {
  action: (input: FormData) => Promise<ActionState>;
  submit: string;
  variant?: ButtonVariant;
  children?: ReactNode;
  className?: string;
  /** Pregunta previa para acciones que no se deshacen. */
  confirm?: string;
  /** Vacía los campos al guardar: para cargar varios seguidos. */
  reset?: boolean;
  compact?: boolean;
}

/** Si el servidor rechaza algo, lo escrito queda en pantalla y el motivo se lee al lado del botón. */
export function ActionForm({ action, submit, variant, children, className = "grid gap-4", confirm: question, reset, compact }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<ActionState>();
  const [pending, start] = useTransition();

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (question && !window.confirm(question)) return;
    const data = new FormData(e.currentTarget);
    setState(undefined);
    start(async () => {
      const result = await action(data).catch((error: unknown) => {
        // Las redirecciones de Next viajan como excepción: hay que dejarlas pasar.
        if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) throw error;
        return { ok: false, message: "No hay conexión con el servidor. Probá de nuevo." };
      });
      if (!result) return;
      setState(result);
      if (result.ok && reset) form.current?.reset();
    });
  };

  return (
    <form ref={form} onSubmit={onSubmit} className={className}>
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" variant={variant} disabled={pending} className={compact ? "min-h-11! px-4! py-2!" : ""}>{pending ? "Guardando…" : submit}</Button>
        {state && <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-luzu" : "text-error"}>{state.message}</p>}
      </div>
    </form>
  );
}
