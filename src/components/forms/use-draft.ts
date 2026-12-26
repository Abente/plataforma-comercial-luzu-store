"use client";

import { useEffect, useRef } from "react";
import { customer } from "@/components/commerce/visit";
import type { DefaultValues, FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Conserva el avance si se recarga la página o se vuelve atrás.
 * sessionStorage a propósito: son datos personales y se borran al cerrar la pestaña.
 */
export function useDraft<T extends FieldValues, O>(
  key: string,
  form: UseFormReturn<T, unknown, O>,
  step: number,
  setStep: (step: number) => void,
  overrides?: Partial<T>,
) {
  const ready = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as { values: T; step: number } | null;
      const known = customer.get();
      for (const field of ["name", "phone", "instagram"] as const) {
        if (known?.[field] && field in form.getValues()) form.setValue(field as never, known[field] as never);
      }
      if (saved) {
        form.reset({ ...form.getValues(), ...saved.values, ...overrides } as DefaultValues<T>);
        setStep(saved.step);
      }
    } catch {
      // Borrador ilegible o almacenamiento bloqueado: se empieza de cero.
    }
    ready.current = true;
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const save = () => {
      if (!ready.current) return;
      try {
        sessionStorage.setItem(key, JSON.stringify({ values: form.getValues(), step }));
      } catch {}
    };
    save();
    const { unsubscribe } = form.watch(save);
    return unsubscribe;
  }, [form, key, step]);

  return {
    clear() {
      ready.current = false;
      try {
        sessionStorage.removeItem(key);
      } catch {}
    },
  };
}
